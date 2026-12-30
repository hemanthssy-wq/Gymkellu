-- Gymkellu: members may plan their own days ("Change this day").
-- They can write personal plans and workouts assigned to themselves, and
-- nothing shared or belonging to somebody else. Safe to run more than once.

drop policy if exists "member writes own plans" on public.workout_plans;
create policy "member writes own plans" on public.workout_plans for all to authenticated
  using (group_id = (select public.my_group_id()) and assigned_to = (select auth.uid()))
  with check (group_id = (select public.my_group_id()) and assigned_to = (select auth.uid()));

drop policy if exists "member writes own schedule" on public.scheduled_workouts;
create policy "member writes own schedule" on public.scheduled_workouts for all to authenticated
  using (group_id = (select public.my_group_id()) and assigned_to = (select auth.uid()))
  with check (group_id = (select public.my_group_id()) and assigned_to = (select auth.uid()));

drop policy if exists "member writes own prescribed exercises" on public.workout_exercises;
create policy "member writes own prescribed exercises" on public.workout_exercises for all to authenticated
  using (exists (select 1 from public.scheduled_workouts w
    where w.id = scheduled_workout_id and w.assigned_to = (select auth.uid())))
  with check (exists (select 1 from public.scheduled_workouts w
    where w.id = scheduled_workout_id and w.assigned_to = (select auth.uid())));

-- The same function as before, except that members may use it for themselves.
create or replace function public.create_weekly_plan(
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
  if not public.is_admin() and p_assigned_to is distinct from auth.uid() then
    raise exception 'Only an admin can change other people''s schedules.' using errcode = '42501';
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
