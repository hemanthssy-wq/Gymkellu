-- Gymkellu: multi-step operations that must succeed or fail as a whole.
-- All of them run as the caller ("security invoker"), so row level security
-- still applies to every statement inside.

create function public.replace_workout_exercises(p_workout uuid, p_exercises jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.workout_exercises where scheduled_workout_id = p_workout;
  insert into public.workout_exercises
    (scheduled_workout_id, exercise_id, sort_order, sets, reps, duration_seconds, rest_seconds)
  select p_workout, (e ->> 'exercise_id')::uuid, (ord - 1)::int, (e ->> 'sets')::int,
         (e ->> 'reps')::int, (e ->> 'duration_seconds')::int, (e ->> 'rest_seconds')::int
  from jsonb_array_elements(coalesce(p_exercises, '[]'::jsonb)) with ordinality as x (e, ord);
end $$;

-- Lays a 7-day routine over p_weeks weeks. Days before p_today are left out.
-- Days that already hold a workout for the same person are replaced, unless
-- somebody has already started that workout.
create function public.create_weekly_plan(
  p_name text, p_assigned_to uuid, p_start_date date, p_weeks int, p_today date, p_days jsonb
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_group uuid := public.my_group_id();
  v_plan uuid;
  v_workout uuid;
  v_day jsonb;
  v_date date;
  v_created int := 0;
  v_kept int := 0;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can create plans.' using errcode = '42501';
  end if;

  insert into public.workout_plans (group_id, assigned_to, created_by, name, start_date, weeks)
  values (v_group, p_assigned_to, auth.uid(), btrim(p_name), p_start_date, p_weeks)
  returning id into v_plan;

  for w in 0 .. p_weeks - 1 loop
    for v_day in select * from jsonb_array_elements(p_days) loop
      v_date := p_start_date + w * 7 + (v_day ->> 'day')::int;
      continue when v_date < p_today;

      select id into v_workout from public.scheduled_workouts
      where group_id = v_group and scheduled_date = v_date
        and assigned_to is not distinct from p_assigned_to;

      if v_workout is not null then
        if exists (select 1 from public.workout_sessions where scheduled_workout_id = v_workout) then
          v_kept := v_kept + 1;
          continue;
        end if;
        delete from public.scheduled_workouts where id = v_workout;
      end if;

      insert into public.scheduled_workouts
        (group_id, plan_id, assigned_to, scheduled_date, category, title)
      values (v_group, v_plan, p_assigned_to, v_date,
              (v_day ->> 'category')::public.workout_category, v_day ->> 'title')
      returning id into v_workout;
      perform public.replace_workout_exercises(v_workout, v_day -> 'exercises');
      v_created := v_created + 1;
    end loop;
  end loop;

  if v_created = 0 then
    raise exception 'Every day in this plan is in the past or already trained. Pick a later week.'
      using errcode = 'P0001';
  end if;
  return jsonb_build_object('plan_id', v_plan, 'created', v_created, 'kept', v_kept);
end $$;

-- Creates or edits one workout. With p_later_weeks, the same weekday in the
-- later weeks of the same plan gets the same content.
create function public.save_scheduled_workout(
  p_id uuid, p_assigned_to uuid, p_date date, p_category public.workout_category,
  p_title text, p_notes text, p_exercises jsonb, p_later_weeks boolean default false
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_plan uuid;
  v_old_date date;
  v_other uuid;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can change the schedule.' using errcode = '42501';
  end if;

  if v_id is null then
    insert into public.scheduled_workouts (group_id, assigned_to, scheduled_date, category, title, notes)
    values (public.my_group_id(), p_assigned_to, p_date, p_category, btrim(p_title), coalesce(p_notes, ''))
    returning id into v_id;
  else
    select plan_id, scheduled_date into v_plan, v_old_date
    from public.scheduled_workouts where id = v_id for update;
    if not found then
      raise exception 'That workout no longer exists.' using errcode = 'P0002';
    end if;
    update public.scheduled_workouts
    set assigned_to = p_assigned_to, scheduled_date = p_date, category = p_category,
        title = btrim(p_title), notes = coalesce(p_notes, '')
    where id = v_id;
  end if;
  perform public.replace_workout_exercises(v_id, p_exercises);

  if p_later_weeks and v_plan is not null then
    for v_other in
      select w.id from public.scheduled_workouts w
      where w.plan_id = v_plan and w.id <> v_id and w.scheduled_date > v_old_date
        and extract(isodow from w.scheduled_date) = extract(isodow from v_old_date)
        and not exists (select 1 from public.workout_sessions s where s.scheduled_workout_id = w.id)
    loop
      update public.scheduled_workouts
      set category = p_category, title = btrim(p_title), notes = coalesce(p_notes, '')
      where id = v_other;
      perform public.replace_workout_exercises(v_other, p_exercises);
    end loop;
  end if;
  return v_id;
end $$;

-- Deletes a plan and its workouts from p_today on, keeping anything already trained.
create function public.delete_plan(p_plan uuid, p_today date) returns int
language plpgsql security invoker set search_path = '' as $$
declare v_deleted int;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can delete plans.' using errcode = '42501';
  end if;
  delete from public.scheduled_workouts w
  where w.plan_id = p_plan and w.scheduled_date >= p_today
    and not exists (select 1 from public.workout_sessions s where s.scheduled_workout_id = w.id);
  get diagnostics v_deleted = row_count;
  delete from public.workout_plans where id = p_plan;
  return v_deleted;
end $$;

-- Starts a workout, or returns the session that is already there.
create function public.start_workout(p_workout uuid, p_date date) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_session uuid;
  v_workout public.scheduled_workouts;
begin
  select id into v_session from public.workout_sessions
  where user_id = v_user and scheduled_workout_id = p_workout;
  if found then return v_session; end if;

  if exists (select 1 from public.workout_sessions where user_id = v_user and status = 'in_progress') then
    raise exception 'You already have a workout in progress. Finish or discard it first.' using errcode = 'P0001';
  end if;
  -- p_date is the member's local date, so it may differ from UTC by a day.
  if p_date is null or abs(p_date - (now() at time zone 'utc')::date) > 1 then
    raise exception 'Your device''s date looks wrong. Check it and try again.' using errcode = 'P0001';
  end if;

  select * into v_workout from public.scheduled_workouts
  where id = p_workout and (assigned_to is null or assigned_to = v_user);
  if not found then
    raise exception 'This workout is not assigned to you.' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.workout_exercises where scheduled_workout_id = p_workout) then
    raise exception 'This workout has no exercises yet.' using errcode = 'P0001';
  end if;

  insert into public.workout_sessions
    (user_id, group_id, scheduled_workout_id, title, category, workout_date, exercises_total)
  values (v_user, v_workout.group_id, p_workout, v_workout.title, v_workout.category, p_date,
          (select count(*) from public.workout_exercises where scheduled_workout_id = p_workout))
  returning id into v_session;

  insert into public.session_exercises
    (session_id, user_id, exercise_id, sort_order, target_sets, target_reps, target_duration_seconds, rest_seconds)
  select v_session, v_user, exercise_id, sort_order, sets, reps, duration_seconds, rest_seconds
  from public.workout_exercises where scheduled_workout_id = p_workout;
  return v_session;
end $$;

-- Works out the totals from the recorded sets and closes the session.
create function public.finish_workout(p_session uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_session public.workout_sessions;
begin
  select * into v_session from public.workout_sessions
  where id = p_session and user_id = auth.uid() for update;
  if not found then
    raise exception 'Workout not found.' using errcode = 'P0002';
  end if;
  if v_session.status = 'completed' then return; end if;
  if not exists (select 1 from public.completed_sets where session_id = p_session) then
    raise exception 'Complete at least one set before finishing.' using errcode = 'P0001';
  end if;

  update public.session_exercises e
  set status = case
    when exists (select 1 from public.completed_sets c where c.session_exercise_id = e.id)
      then 'completed' else 'skipped' end::public.exercise_status
  where e.session_id = p_session;

  update public.workout_sessions set
    status = 'completed',
    completed_at = now(),
    duration_seconds = extract(epoch from now() - started_at)::int,
    exercises_completed = (
      select count(*) from public.session_exercises where session_id = p_session and status = 'completed'),
    sets_completed = (select count(*) from public.completed_sets where session_id = p_session),
    total_volume_kg = (
      select coalesce(sum(weight_kg * reps), 0) from public.completed_sets where session_id = p_session)
  where id = p_session;
end $$;

-- All-time totals per member. security_invoker keeps RLS in force.
create view public.member_totals with (security_invoker = true) as
  select user_id,
         count(*)::int as workouts,
         coalesce(sum(duration_seconds), 0)::bigint as seconds,
         coalesce(sum(sets_completed), 0)::int as sets,
         coalesce(sum(total_volume_kg), 0)::float8 as volume_kg
  from public.workout_sessions
  where status = 'completed'
  group by user_id;

revoke all on public.member_totals from anon, authenticated;
grant select on public.member_totals to authenticated, service_role;

-- Functions are callable by everyone unless we say otherwise.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function
  public.my_group_id(), public.is_member(), public.is_admin(), public.shares_group_with(uuid),
  public.replace_workout_exercises(uuid, jsonb),
  public.create_weekly_plan(text, uuid, date, int, date, jsonb),
  public.save_scheduled_workout(uuid, uuid, date, public.workout_category, text, text, jsonb, boolean),
  public.delete_plan(uuid, date), public.start_workout(uuid, date), public.finish_workout(uuid)
to authenticated;
