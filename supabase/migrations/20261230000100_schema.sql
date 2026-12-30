-- Gymkellu: tables, constraints, indexes and housekeeping triggers.

create type public.group_role as enum ('admin', 'member');
create type public.muscle_group as enum (
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'quadriceps',
  'hamstrings', 'glutes', 'calves', 'core', 'cardio'
);
create type public.difficulty as enum ('beginner', 'intermediate', 'advanced');
create type public.tracking_type as enum ('reps', 'time');
create type public.image_position as enum ('start', 'movement', 'finish', 'extra');
create type public.workout_category as enum (
  'push', 'pull', 'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'legs', 'core', 'cardio', 'full_body', 'rest'
);
create type public.session_status as enum ('in_progress', 'completed');
create type public.exercise_status as enum ('pending', 'completed', 'skipped');

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- People ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  avatar_path text,
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  default_rest_seconds int not null default 60 check (default_rest_seconds in (30, 45, 60, 90, 120)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  max_members int not null default 3 check (max_members between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.group_role not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One person belongs to one group. This also gives us the user_id index.
  constraint group_members_one_group_per_user unique (user_id)
);
create index group_members_group_idx on public.group_members (group_id);

-- Exercise library -------------------------------------------------------------

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  muscle_group public.muscle_group not null,
  secondary_muscles text[] not null default '{}',
  equipment text not null default 'Bodyweight' check (char_length(btrim(equipment)) between 1 and 60),
  difficulty public.difficulty not null default 'beginner',
  tracking public.tracking_type not null default 'reps',
  description text not null default '',
  starting_position text not null default '',
  instructions text[] not null default '{}',
  breathing text not null default '',
  common_mistakes text[] not null default '{}',
  safety_tips text[] not null default '{}',
  default_sets int not null default 3 check (default_sets between 1 and 20),
  default_reps int check (default_reps between 1 and 200),
  default_duration_seconds int check (default_duration_seconds between 5 and 14400),
  default_rest_seconds int not null default 60 check (default_rest_seconds between 0 and 600),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exercises_target_matches_tracking check (
    (tracking = 'reps' and default_reps is not null)
    or (tracking = 'time' and default_duration_seconds is not null)
  )
);
create index exercises_muscle_group_idx on public.exercises (muscle_group, name);

create table public.exercise_images (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  storage_path text not null unique,
  position public.image_position not null default 'extra',
  sort_order int not null default 0,
  alt_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index exercise_images_exercise_idx on public.exercise_images (exercise_id, sort_order);

create table public.exercise_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, exercise_id)
);
create index exercise_favorites_exercise_idx on public.exercise_favorites (exercise_id);

-- Planning ---------------------------------------------------------------------

-- A plan is a weekly routine that was laid out over one or more weeks.
-- assigned_to null means "shared with the whole group".
create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  assigned_to uuid references public.profiles (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  start_date date not null check (extract(isodow from start_date) = 1),
  weeks int not null default 1 check (weeks between 1 and 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workout_plans_group_idx on public.workout_plans (group_id, start_date desc);
create index workout_plans_assigned_idx on public.workout_plans (assigned_to);

-- One dated workout. A personal workout replaces the shared one on that date.
create table public.scheduled_workouts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  plan_id uuid references public.workout_plans (id) on delete set null,
  assigned_to uuid references public.profiles (id) on delete cascade,
  scheduled_date date not null,
  category public.workout_category not null,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scheduled_workouts_one_per_day
    unique nulls not distinct (group_id, scheduled_date, assigned_to)
);
create index scheduled_workouts_plan_idx on public.scheduled_workouts (plan_id);
create index scheduled_workouts_assigned_idx on public.scheduled_workouts (assigned_to);

-- The exercises prescribed for a scheduled workout.
create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  scheduled_workout_id uuid not null references public.scheduled_workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  sort_order int not null default 0,
  sets int not null check (sets between 1 and 20),
  reps int check (reps between 1 and 200),
  duration_seconds int check (duration_seconds between 5 and 14400),
  rest_seconds int not null default 60 check (rest_seconds between 0 and 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reps is not null or duration_seconds is not null)
);
create index workout_exercises_workout_idx on public.workout_exercises (scheduled_workout_id, sort_order);
create index workout_exercises_exercise_idx on public.workout_exercises (exercise_id);

-- Tracking ---------------------------------------------------------------------

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  -- No action (checked at the end of the statement): a workout somebody has
  -- already trained cannot be deleted, but deleting a user still cascades.
  scheduled_workout_id uuid not null references public.scheduled_workouts (id),
  title text not null,
  category public.workout_category not null,
  workout_date date not null,
  status public.session_status not null default 'in_progress',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  duration_seconds int check (duration_seconds >= 0),
  exercises_total int not null default 0,
  exercises_completed int not null default 0,
  sets_completed int not null default 0,
  total_volume_kg numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, scheduled_workout_id),
  check ((status = 'completed') = (completed_at is not null))
);
create unique index workout_sessions_one_active on public.workout_sessions (user_id) where status = 'in_progress';
create index workout_sessions_user_date_idx on public.workout_sessions (user_id, workout_date desc);
create index workout_sessions_group_date_idx on public.workout_sessions (group_id, workout_date desc);
create index workout_sessions_workout_idx on public.workout_sessions (scheduled_workout_id);

-- A snapshot of the prescription taken when the workout starts, so later edits
-- to the plan never rewrite somebody's history.
create table public.session_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  sort_order int not null default 0,
  target_sets int not null check (target_sets between 1 and 20),
  target_reps int,
  target_duration_seconds int,
  rest_seconds int not null default 60,
  status public.exercise_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, session_id, user_id),
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade
);
create index session_exercises_session_idx on public.session_exercises (session_id, sort_order);
create index session_exercises_exercise_idx on public.session_exercises (exercise_id);

create table public.completed_sets (
  id uuid primary key default gen_random_uuid(),
  session_exercise_id uuid not null,
  session_id uuid not null,
  user_id uuid not null,
  set_number int not null check (set_number between 1 and 50),
  weight_kg numeric(6, 2) check (weight_kg between 0 and 1000),
  reps int check (reps between 0 and 1000),
  duration_seconds int check (duration_seconds between 0 and 14400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_exercise_id, set_number),
  -- The composite key guarantees a set can only hang off its owner's session.
  foreign key (session_exercise_id, session_id, user_id)
    references public.session_exercises (id, session_id, user_id) on delete cascade
);
create index completed_sets_session_idx on public.completed_sets (session_id);
create index completed_sets_user_idx on public.completed_sets (user_id);

-- session_exercise_id null = a note about the whole workout.
create table public.workout_notes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null,
  session_exercise_id uuid,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_notes_one_per_target unique nulls not distinct (session_id, session_exercise_id),
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade,
  foreign key (session_exercise_id, session_id, user_id)
    references public.session_exercises (id, session_id, user_id) on delete cascade
);
create index workout_notes_user_idx on public.workout_notes (user_id);

-- updated_at on every table ------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'groups', 'group_members', 'exercises', 'exercise_images',
    'exercise_favorites', 'workout_plans', 'scheduled_workouts', 'workout_exercises',
    'workout_sessions', 'session_exercises', 'completed_sets', 'workout_notes'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
       for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- The single private group this deployment serves.
insert into public.groups (name, max_members) values ('Gymkellu Crew', 3);
