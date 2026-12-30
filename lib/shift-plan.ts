// Pure rules for "Change this day": pick what a day should be, and the rest of
// the plan carries on in its own order from there. No database code. The page
// uses it for the preview and the server action uses it for the real change.
import type { Role, ScheduledWorkout } from "@/types";
import { addDays, startOfWeek } from "./dates";

const MAX_DAYS = 84; // The longest plan is 12 weeks.

type PlanSpan = { start_date: string; weeks: number };

/** `source` is the workout whose content lands on `date`. Null means a rest day. */
export type ShiftedDay = { date: string; source: ScheduledWorkout | null };
export type ShiftOption = { key: string; title: string; days: ShiftedDay[] };

const isRest = (w: ScheduledWorkout | null) => !w || w.category === "rest";
const keyOf = (w: ScheduledWorkout | null) => (isRest(w) ? "rest" : `${w!.category}:${w!.title}`);
export const shiftedTitle = (w: ScheduledWorkout | null) => (isRest(w) ? "Rest Day" : w!.title);

/** Everything a plan could cover, for loading it together with the workouts around it. */
export const planWindow = (plan: PlanSpan) => ({ from: plan.start_date, to: addDays(plan.start_date, MAX_DAYS - 1) });

/**
 * Reads a plan as an endless routine: the workout `n` days after `from`. Past
 * the end it repeats the week before, so every week keeps its shape.
 */
function readRoutine(planned: ScheduledWorkout[], from: string) {
  const byDate = new Map(planned.map((w) => [w.scheduled_date, w]));
  const dates = [...byDate.keys()].sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  const known: (ScheduledWorkout | null)[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) known.push(byDate.get(d) ?? null);
  // A plan of less than a week says nothing about the missing weekdays, so
  // carry on with the smallest pattern that fits what is there.
  let period = 1;
  while (period < known.length && !known.every((w, i) => i < period || keyOf(w) === keyOf(known[i - period]))) period++;

  return (n: number): ScheduledWorkout | null => {
    const date = addDays(from, n);
    if (known.length < 7) {
      const index = Math.round((Date.parse(date) - Date.parse(first)) / 86_400_000);
      return known[index % period];
    }
    for (let d = date; d >= first; d = addDays(d, -7)) if (byDate.has(d)) return byDate.get(d)!;
    for (let d = date; d <= last; d = addDays(d, 7)) if (byDate.has(d)) return byDate.get(d)!;
    return null; // This weekday is always free.
  };
}

/**
 * What `workout` could become, and what every day from there on would then be.
 * `person` null changes the plan itself. Otherwise a shared plan stays as it is
 * and the result is meant for that person alone.
 */
export function shiftOptions(workout: ScheduledWorkout, plan: PlanSpan, schedule: ScheduledWorkout[], person: string | null): ShiftOption[] {
  const window = planWindow(plan);
  const planned = schedule.filter((w) => w.plan_id === workout.plan_id && w.assigned_to === workout.assigned_to
    && w.scheduled_date >= window.from && w.scheduled_date <= window.to);
  const from = workout.scheduled_date;
  if (!planned.some((w) => w.scheduled_date === from)) return [];

  const routine = readRoutine(planned, from);
  const lastPlanned = planned.map((w) => w.scheduled_date).sort().at(-1)!;
  const endOfPlan = addDays(plan.start_date, plan.weeks * 7 - 1);
  const end = lastPlanned > endOfPlan ? lastPlanned : endOfPlan;

  const owner = person ?? workout.assigned_to;
  const stays = (date: string) => schedule.some((w) => w.scheduled_date === date && (
    // Already trained or started: by anyone for the plan itself, by this person for a copy.
    (w.assigned_to === workout.assigned_to && w.workout_sessions.some((s) => !person || s.user_id === person))
    // Another workout was put on this day on purpose.
    || (w.assigned_to === owner && w.plan_id !== workout.plan_id)
  ));

  // The same workout can come up twice a week. Choose the one that is closest
  // to its rest day, so nobody ends up training a long stretch without one.
  const daysToRest = (n: number) => {
    for (let i = 0; i < 7; i++) if (isRest(routine(n + i))) return i;
    return 7;
  };
  const best = new Map<string, number>();
  for (let n = 1; n < 7; n++) {
    const key = keyOf(routine(n));
    if (key === keyOf(workout)) continue;
    const current = best.get(key);
    if (current === undefined || daysToRest(n) < daysToRest(current)) best.set(key, n);
  }

  return [...best].map(([key, offset]) => {
    const days: ShiftedDay[] = [];
    for (let date = from, n = 0; date <= end; date = addDays(date, 1), n++) {
      if (!stays(date)) days.push({ date, source: routine(n + offset) });
    }
    return { key, title: shiftedTitle(routine(offset)), days };
  });
}

/**
 * Who `me` can make a change for. Null is the plan as it stands: everyone, or
 * its one owner. Admins can change anybody's days, members only their own.
 */
export function shiftTargets(
  workout: ScheduledWorkout, schedule: ScheduledWorkout[], me: { id: string; role: Role }, memberIds: string[],
): (string | null)[] {
  const targets: (string | null)[] = [];
  if (!workout.workout_sessions.length) targets.push(null);
  if (!workout.assigned_to && memberIds.length > 1) {
    targets.push(...memberIds.filter((id) => !workout.workout_sessions.some((s) => s.user_id === id)
      && !schedule.some((w) => w.assigned_to === id && w.scheduled_date === workout.scheduled_date)));
  }
  return me.role === "admin" ? targets : targets.filter((person) => (person ?? workout.assigned_to) === me.id);
}

/** The `create_weekly_plan` arguments that place `days` one by one. */
export function planPosition(days: ShiftedDay[], from: string, end = days.at(-1)?.date ?? from) {
  const monday = startOfWeek(from);
  const dayNumber = (date: string) => Math.round((Date.parse(date) - Date.parse(monday)) / 86_400_000);
  return { monday, dayNumber, weeks: Math.min(12, Math.floor(dayNumber(end) / 7) + 1) };
}
