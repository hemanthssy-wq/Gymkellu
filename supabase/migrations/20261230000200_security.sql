-- Gymkellu: who may do what. Every rule here is enforced by the database,
-- whatever the app's screens show or hide.

-- Helpers ------------------------------------------------------------------------
-- They are "security definer" so that policies on group_members can use them
-- without recursing into themselves. They only ever answer about the caller.

create function public.my_group_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select group_id from public.group_members where user_id = (select auth.uid())
$$;

create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where user_id = (select auth.uid()))
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where user_id = (select auth.uid()) and role = 'admin'
  )
$$;

create function public.shares_group_with(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.group_members me
    join public.group_members them on them.group_id = me.group_id
    where me.user_id = (select auth.uid()) and them.user_id = p_user
  )
$$;

-- New login -> profile. This gives no access to anything: only a row in
-- group_members does, and only the server's secret key can create one.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Member'
    ), 40)
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.enforce_member_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max int;
begin
  -- Lock the group so two invites at once cannot both take the last seat.
  select max_members into v_max from public.groups where id = new.group_id for update;
  if (select count(*) from public.group_members where group_id = new.group_id) >= v_max then
    raise exception 'This group is full (% members).', v_max using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger enforce_member_limit before insert on public.group_members
  for each row execute function public.enforce_member_limit();

create function public.keep_one_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    perform 1 from public.groups where id = old.group_id for update;
    -- Deleting the whole group, or the person's account in the Supabase
    -- dashboard, is let through. After that, npm run setup makes a new admin.
    if found and exists (select 1 from public.profiles where id = old.user_id) and not exists (
      select 1 from public.group_members
      where group_id = old.group_id and role = 'admin' and id <> old.id
    ) then
      raise exception 'The group needs at least one admin.' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger keep_one_admin before update or delete on public.group_members
  for each row execute function public.keep_one_admin();

-- Table privileges -----------------------------------------------------------------
-- Signed-out visitors get nothing at all.

revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;

grant select on all tables in schema public to authenticated;
grant update (display_name, avatar_path, weight_unit, default_rest_seconds) on public.profiles to authenticated;
grant update (name) on public.groups to authenticated;
grant update (role) on public.group_members to authenticated;
grant delete on public.group_members to authenticated;
grant insert, update, delete on
  public.exercises, public.exercise_images, public.exercise_favorites,
  public.workout_plans, public.scheduled_workouts, public.workout_exercises,
  public.workout_sessions, public.session_exercises, public.completed_sets,
  public.workout_notes
to authenticated;

-- Row level security ------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_images enable row level security;
alter table public.exercise_favorites enable row level security;
alter table public.workout_plans enable row level security;
alter table public.scheduled_workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.session_exercises enable row level security;
alter table public.completed_sets enable row level security;
alter table public.workout_notes enable row level security;

-- People
create policy "read own and group profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_group_with(id));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select public.is_member()))
  with check (
    id = (select auth.uid())
    and (avatar_path is null or avatar_path like (select auth.uid())::text || '/%')
  );

create policy "read own group" on public.groups for select to authenticated
  using (id = (select public.my_group_id()));
create policy "admin renames group" on public.groups for update to authenticated
  using (id = (select public.my_group_id()) and (select public.is_admin()))
  with check (id = (select public.my_group_id()));

create policy "read group members" on public.group_members for select to authenticated
  using (group_id = (select public.my_group_id()));
create policy "admin changes roles" on public.group_members for update to authenticated
  using (group_id = (select public.my_group_id()) and (select public.is_admin()))
  with check (group_id = (select public.my_group_id()));
create policy "admin removes members" on public.group_members for delete to authenticated
  using (group_id = (select public.my_group_id()) and (select public.is_admin()));
-- No insert policy on purpose: seats are created by the server's secret key only.

-- Library: members read, admins write
create policy "members read exercises" on public.exercises for select to authenticated
  using ((select public.is_member()));
create policy "admin inserts exercises" on public.exercises for insert to authenticated
  with check ((select public.is_admin()));
create policy "admin updates exercises" on public.exercises for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes exercises" on public.exercises for delete to authenticated
  using ((select public.is_admin()));

create policy "members read exercise images" on public.exercise_images for select to authenticated
  using ((select public.is_member()));
create policy "admin inserts exercise images" on public.exercise_images for insert to authenticated
  with check ((select public.is_admin()));
create policy "admin updates exercise images" on public.exercise_images for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes exercise images" on public.exercise_images for delete to authenticated
  using ((select public.is_admin()));

create policy "own favorites" on public.exercise_favorites for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));

-- Planning: the group reads, admins write
create policy "group reads plans" on public.workout_plans for select to authenticated
  using (group_id = (select public.my_group_id()));
create policy "admin writes plans" on public.workout_plans for all to authenticated
  using (group_id = (select public.my_group_id()) and (select public.is_admin()))
  with check (
    group_id = (select public.my_group_id()) and (select public.is_admin())
    and (assigned_to is null or public.shares_group_with(assigned_to))
  );

create policy "group reads schedule" on public.scheduled_workouts for select to authenticated
  using (group_id = (select public.my_group_id()));
create policy "admin writes schedule" on public.scheduled_workouts for all to authenticated
  using (group_id = (select public.my_group_id()) and (select public.is_admin()))
  with check (
    group_id = (select public.my_group_id()) and (select public.is_admin())
    and (assigned_to is null or public.shares_group_with(assigned_to))
  );

-- The sub-select is itself filtered by the policy above.
create policy "group reads prescribed exercises" on public.workout_exercises for select to authenticated
  using (exists (select 1 from public.scheduled_workouts w where w.id = scheduled_workout_id));
create policy "admin writes prescribed exercises" on public.workout_exercises for all to authenticated
  using ((select public.is_admin())
    and exists (select 1 from public.scheduled_workouts w where w.id = scheduled_workout_id))
  with check ((select public.is_admin())
    and exists (select 1 from public.scheduled_workouts w where w.id = scheduled_workout_id));

-- Tracking. The group sees that a workout happened and its totals; the sets,
-- weights and notes stay private to the person who trained. Nobody, admins
-- included, can write to somebody else's records.
create policy "group reads sessions" on public.workout_sessions for select to authenticated
  using (group_id = (select public.my_group_id()));
create policy "insert own sessions" on public.workout_sessions for insert to authenticated
  with check (
    user_id = (select auth.uid()) and group_id = (select public.my_group_id())
    and exists (
      select 1 from public.scheduled_workouts w
      where w.id = scheduled_workout_id
        and (w.assigned_to is null or w.assigned_to = (select auth.uid()))
    )
  );
create policy "update own sessions" on public.workout_sessions for update to authenticated
  using (user_id = (select auth.uid()) and group_id = (select public.my_group_id()))
  with check (user_id = (select auth.uid()) and group_id = (select public.my_group_id()));
create policy "delete own sessions" on public.workout_sessions for delete to authenticated
  using (user_id = (select auth.uid()) and group_id = (select public.my_group_id()));

create policy "own session exercises" on public.session_exercises for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy "own sets" on public.completed_sets for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy "own notes" on public.workout_notes for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
