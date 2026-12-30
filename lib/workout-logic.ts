// Pure rules about schedules: who trains what on which day, and how that adds
// up to a status, a week and a streak. No database code, so it is easy to test.
import type { PrescribedExercise, ScheduledWorkout } from "@/types";
import { addDays, weekDates } from "./dates";

export type WorkoutStatus = "completed" | "in_progress" | "today" | "upcoming" | "missed" | "rest";

type Prescription = Omit<PrescribedExercise, "exercise_id">;

const SECONDS_PER_REP = 4;
const CHANGEOVER_SECONDS = 60;

export function estimateMinutes(exercises: Prescription[]) {
  const seconds = exercises.reduce((total, e) => {
    const work = e.duration_seconds ?? (e.reps ?? 0) * SECONDS_PER_REP;
    return total + e.sets * work + (e.sets - 1) * e.rest_seconds + CHANGEOVER_SECONDS;
  }, 0);
  return Math.round(seconds / 60);
}

export function sessionOf(workout: ScheduledWorkout, userId: string) {
  return workout.workout_sessions.find((s) => s.user_id === userId);
}

/**
 * The one workout that counts for a member on each date. A personal workout
 * replaces the shared one, unless the member already trained the shared one.
 */
export function workoutsFor(userId: string, workouts: ScheduledWorkout[]) {
  const byDate = new Map<string, ScheduledWorkout>();
  const rank = (w: ScheduledWorkout) => (sessionOf(w, userId) ? 2 : w.assigned_to ? 1 : 0);
  for (const w of workouts) {
    if (w.assigned_to && w.assigned_to !== userId) continue;
    const current = byDate.get(w.scheduled_date);
    if (!current || rank(w) > rank(current)) byDate.set(w.scheduled_date, w);
  }
  return byDate;
}

export function statusOf(workout: ScheduledWorkout, userId: string, today: string): WorkoutStatus {
  const session = sessionOf(workout, userId);
  if (session) return session.status;
  if (workout.category === "rest") return "rest";
  if (workout.scheduled_date === today) return "today";
  return workout.scheduled_date > today ? "upcoming" : "missed";
}

/** Planned and completed workouts for a member between Monday and Sunday. */
export function weekProgress(userId: string, workouts: ScheduledWorkout[], monday: string) {
  const mine = workoutsFor(userId, workouts);
  const planned = weekDates(monday)
    .map((d) => mine.get(d))
    .filter((w) => w !== undefined && w.category !== "rest");
  const done = planned.filter((w) => sessionOf(w!, userId)?.status === "completed").length;
  return { planned: planned.length, done, percent: planned.length ? Math.round((done / planned.length) * 100) : 0 };
}

/**
 * Scheduled workouts completed in a row, counting back from today. Rest days
 * and empty days neither add to a streak nor break it, and today only counts
 * once it is done.
 */
export function currentStreak(userId: string, workouts: ScheduledWorkout[], today: string) {
  const mine = [...workoutsFor(userId, workouts).values()]
    .filter((w) => w.scheduled_date <= today && w.category !== "rest")
    .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date));
  let streak = 0;
  for (const w of mine) {
    if (sessionOf(w, userId)?.status === "completed") streak++;
    else if (w.scheduled_date !== today) break;
  }
  return streak;
}

/** Sums a value per week for the last `weeks` weeks, oldest first. */
export function weeklyTotals<T extends { workout_date: string }>(
  items: T[], thisMonday: string, weeks: number, value: (item: T) => number,
) {
  return Array.from({ length: weeks }, (_, i) => {
    const monday = addDays(thisMonday, (i - weeks + 1) * 7);
    const end = addDays(monday, 7);
    const total = items
      .filter((s) => s.workout_date >= monday && s.workout_date < end)
      .reduce((sum, s) => sum + value(s), 0);
    return { monday, total };
  });
}
