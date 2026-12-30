import "server-only";
import { cache } from "react";
import { addDays } from "@/lib/dates";
import { thumbnailUrl } from "@/lib/images";
import { planWindow } from "@/lib/shift-plan";
import { createClient } from "@/lib/supabase/server";
import type { ScheduledWorkout, SessionSummary } from "@/types";

const SESSION_FIELDS =
  "id, user_id, title, category, workout_date, status, completed_at, duration_seconds, exercises_total, exercises_completed, sets_completed, total_volume_kg" as const;

/** How far back streaks and weekly charts look. */
export const HISTORY_DAYS = 180;

/** The whole group's schedule between two dates, newest first. */
export const getSchedule = cache(async (from: string, to: string): Promise<ScheduledWorkout[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scheduled_workouts")
    .select("id, scheduled_date, assigned_to, category, title, plan_id, workout_sessions(id, user_id, status)")
    .gte("scheduled_date", from)
    .lte("scheduled_date", to)
    .order("scheduled_date", { ascending: false });
  if (error) throw error;
  return data;
});

export async function getWorkout(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scheduled_workouts")
    .select(
      `id, scheduled_date, assigned_to, category, title, notes, plan_id,
       workout_plans(name),
       workout_sessions(id, user_id, status),
       workout_exercises(id, exercise_id, sort_order, sets, reps, duration_seconds, rest_seconds,
         exercises(slug, name, muscle_group, equipment, exercise_images(storage_path, position, sort_order)))`,
    )
    .eq("id", id)
    .order("sort_order", { referencedTable: "workout_exercises" })
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    ...data,
    workout_exercises: data.workout_exercises.map(({ exercises, ...e }) => ({
      ...e,
      slug: exercises!.slug,
      name: exercises!.name,
      muscle_group: exercises!.muscle_group,
      equipment: exercises!.equipment,
      thumbnail: thumbnailUrl(exercises!.exercise_images),
    })),
  };
}
export type WorkoutDetails = NonNullable<Awaited<ReturnType<typeof getWorkout>>>;

/** Finished workouts, newest first. Leave userId out for the whole group. */
export async function getCompletedSessions({ userId, since, limit = 50, offset = 0 }: {
  userId?: string; since?: string; limit?: number; offset?: number;
} = {}): Promise<SessionSummary[]> {
  const supabase = await createClient();
  let query = supabase
    .from("workout_sessions")
    .select(SESSION_FIELDS)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (userId) query = query.eq("user_id", userId);
  if (since) query = query.gte("workout_date", since);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getActiveSession(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .select("id, title, scheduled_workout_id, exercises_total, session_exercises(target_sets, status, completed_sets(id))")
    .eq("user_id", userId)
    .eq("status", "in_progress")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const planned = data.session_exercises.filter((e) => e.status !== "skipped");
  const target = planned.reduce((n, e) => n + Math.max(e.target_sets, e.completed_sets.length), 0);
  const done = planned.reduce((n, e) => n + e.completed_sets.length, 0);
  return {
    id: data.id,
    title: data.title,
    workoutId: data.scheduled_workout_id,
    percent: target ? Math.round((done / target) * 100) : 0,
  };
}

export async function getTotals() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("member_totals").select("*");
  if (error) throw error;
  return new Map(
    data.map((t) => [t.user_id!, {
      workouts: t.workouts ?? 0, seconds: t.seconds ?? 0, sets: t.sets ?? 0, volumeKg: t.volume_kg ?? 0,
    }]),
  );
}

/** A planned workout, its plan, and everything scheduled around it. Null if it isn't part of a plan. */
export const getShiftData = cache(async (workoutId: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scheduled_workouts").select("workout_plans(id, name, start_date, weeks)").eq("id", workoutId).maybeSingle();
  if (error) throw error;
  const plan = data?.workout_plans;
  if (!plan) return null;
  const { from, to } = planWindow(plan);
  const schedule = await getSchedule(from, to);
  const workout = schedule.find((w) => w.id === workoutId);
  return workout ? { plan, workout, schedule } : null;
});
export type ShiftData = NonNullable<Awaited<ReturnType<typeof getShiftData>>>;

const GUIDE_FIELDS = `slug, name, muscle_group, equipment, starting_position, instructions, breathing, common_mistakes,
  exercise_images(id, storage_path, position, sort_order, alt_text)` as const;

/** Everything about one of the caller's own sessions, active or finished. */
export async function getSession(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .select(
      `${SESSION_FIELDS}, started_at, scheduled_workout_id,
       scheduled_workouts(notes),
       workout_notes(session_exercise_id, body),
       session_exercises(id, exercise_id, sort_order, target_sets, target_reps, target_duration_seconds, rest_seconds, status,
         exercises(${GUIDE_FIELDS}),
         completed_sets(set_number, weight_kg, reps, duration_seconds))`,
    )
    .eq("id", id)
    .order("sort_order", { referencedTable: "session_exercises" })
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    ...data,
    session_exercises: data.session_exercises.map((e) => ({
      ...e,
      exercises: e.exercises!,
      completed_sets: [...e.completed_sets].sort((a, b) => a.set_number - b.set_number),
    })),
  };
}
export type SessionDetails = NonNullable<Awaited<ReturnType<typeof getSession>>>;
export type SessionExercise = SessionDetails["session_exercises"][number];

/** The kinds of cardio a member can pick from during a workout. */
export async function getCardioChoices() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .select(`id, ${GUIDE_FIELDS}`)
    .eq("muscle_group", "cardio")
    .eq("is_archived", false)
    .order("name");
  if (error) throw error;
  return data;
}
export type CardioChoice = Awaited<ReturnType<typeof getCardioChoices>>[number];

/** The caller's recorded sets for some exercises, newest session first. */
export async function getSetHistory(exerciseIds: string[], today: string, exceptSession?: string) {
  if (!exerciseIds.length) return [];
  const supabase = await createClient();
  let query = supabase
    .from("session_exercises")
    .select("exercise_id, session_id, workout_sessions!inner(workout_date, status), completed_sets(set_number, weight_kg, reps, duration_seconds)")
    .in("exercise_id", exerciseIds)
    .eq("workout_sessions.status", "completed")
    .gte("workout_sessions.workout_date", addDays(today, -HISTORY_DAYS))
    .order("created_at", { ascending: false })
    .limit(300);
  if (exceptSession) query = query.neq("session_id", exceptSession);
  const { data, error } = await query;
  if (error) throw error;
  return data
    .filter((row) => row.completed_sets.length > 0)
    .map((row) => ({
      exerciseId: row.exercise_id,
      date: row.workout_sessions.workout_date,
      sets: [...row.completed_sets].sort((a, b) => a.set_number - b.set_number),
    }));
}
export type SetHistory = Awaited<ReturnType<typeof getSetHistory>>;

export async function getPlans() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_plans")
    .select("id, name, assigned_to, start_date, weeks, scheduled_workouts(id, category)")
    .order("start_date", { ascending: false });
  if (error) throw error;
  return data;
}
