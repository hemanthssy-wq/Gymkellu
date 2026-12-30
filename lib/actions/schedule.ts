"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CATEGORIES } from "@/lib/constants";
import { isIsoDate, weekdayIndex } from "@/lib/dates";
import { getMember, getMembers } from "@/lib/data/member";
import { getShiftData } from "@/lib/data/workouts";
import { planPosition, shiftOptions, shiftTargets } from "@/lib/shift-plan";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, WorkoutCategory } from "@/types";
import { fail, ok } from "./shared";

const date = z.string().refine(isIsoDate, "Choose a valid date.");
const category = z.enum(CATEGORIES as [WorkoutCategory, ...WorkoutCategory[]]);
const title = z.string().trim().min(1, "Give the workout a name.").max(80, "Use at most 80 characters for the name.");

const prescribed = z
  .object({
    exercise_id: z.uuid(),
    sets: z.number("Enter the number of sets.").int().min(1, "Use at least 1 set.").max(20, "Use at most 20 sets."),
    reps: z.number().int().min(1, "Use at least 1 rep.").max(200, "Use at most 200 reps.").nullable(),
    duration_seconds: z.number().int().min(5, "Use at least 5 seconds.").max(14400, "Use at most 4 hours.").nullable(),
    rest_seconds: z.number("Enter the rest time.").int().min(0).max(600, "Rest at most 10 minutes."),
  })
  .refine((e) => e.reps !== null || e.duration_seconds !== null, "Enter reps or a time for every exercise.");

const day = z
  .object({ category, title, exercises: z.array(prescribed).max(30, "Use at most 30 exercises in a workout.") })
  .refine((d) => d.category === "rest" || d.exercises.length > 0, "Add at least one exercise, or choose Rest Day.")
  .transform((d) => (d.category === "rest" ? { ...d, exercises: [] } : d));

const workout = z.object({
  id: z.uuid().nullable(),
  assignedTo: z.uuid().nullable(),
  date,
  notes: z.string().trim().max(1000, "Use at most 1000 characters for the note."),
  laterWeeks: z.boolean(),
  day,
});
export type WorkoutInput = z.input<typeof workout>;

export async function saveWorkout(input: WorkoutInput): Promise<ActionResult<{ id: string }>> {
  const parsed = workout.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const w = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_scheduled_workout", {
    p_id: w.id, p_assigned_to: w.assignedTo, p_date: w.date, p_category: w.day.category,
    p_title: w.day.title, p_notes: w.notes, p_exercises: w.day.exercises, p_later_weeks: w.laterWeeks,
  });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return ok({ id: data });
}

export async function deleteWorkout(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("scheduled_workouts").delete().eq("id", id).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("That workout no longer exists, or you don't have permission to delete it.");
  revalidatePath("/", "layout");
  return ok(undefined);
}

const plan = z.object({
  name: z.string().trim().min(1, "Give the plan a name.").max(80, "Use at most 80 characters for the name."),
  assignedTo: z.uuid().nullable(),
  startDate: date.refine((d) => weekdayIndex(d) === 0, "A plan starts on a Monday."),
  weeks: z.number("Enter the number of weeks.").int().min(1, "Use at least 1 week.").max(12, "Use at most 12 weeks."),
  days: z
    .array(z.object({ day: z.number().int().min(0).max(6), workout: day }))
    .min(1, "Add a workout to at least one day."),
});
export type PlanInput = z.input<typeof plan>;

export async function createPlan(input: PlanInput): Promise<ActionResult<{ created: number; kept: number }>> {
  const parsed = plan.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const p = parsed.data;
  const { today } = await getMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_weekly_plan", {
    p_name: p.name, p_assigned_to: p.assignedTo, p_start_date: p.startDate, p_weeks: p.weeks, p_today: today,
    p_days: p.days.map((d) => ({ day: d.day, ...d.workout })),
  });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return ok(data as { created: number; kept: number });
}

export async function deletePlan(id: string): Promise<ActionResult<{ deleted: number }>> {
  const { today } = await getMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_plan", { p_plan: id, p_today: today });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return ok({ deleted: data });
}

const shift = z.object({ workoutId: z.uuid(), option: z.string(), person: z.uuid().nullable() });
export type ShiftInput = z.input<typeof shift>;

/** Makes a planned day something else and lets the rest of the plan follow in order. */
export async function shiftPlan(input: ShiftInput): Promise<ActionResult> {
  const parsed = shift.safeParse(input);
  if (!parsed.success) return fail("Choose a workout for this day.");
  const { workoutId, option: key, person } = parsed.data;
  try {
    const supabase = await createClient();
    const [me, members, data] = await Promise.all([getMember(), getMembers(), getShiftData(workoutId)]);
    if (!data) return fail("That workout has changed. Reload the page and try again.");
    const { plan, workout, schedule } = data;
    const from = workout.scheduled_date;
    if (from < me.today) return fail("Days in the past can't be changed.");
    // The database also checks whose days the caller may change.
    if (!shiftTargets(workout, schedule, me, members.map((m) => m.id)).includes(person)) {
      return fail("This day can't be changed for that person. The workout may have been started already.");
    }
    const option = shiftOptions(workout, plan, schedule, person).find((o) => o.key === key);
    if (!option) return fail("The plan has changed. Reload the page and try again.");

    const sourceIds = [...new Set(option.days.flatMap((d) => (d.source ? [d.source.id] : [])))];
    const { data: sources, error: readError } = await supabase
      .from("scheduled_workouts")
      .select("id, category, title, notes, workout_exercises(exercise_id, sets, reps, duration_seconds, rest_seconds)")
      .in("id", sourceIds)
      .order("sort_order", { referencedTable: "workout_exercises" });
    if (readError) return fail(readError);
    const byId = new Map(sources.map((s) => [s.id, s]));
    if (byId.size < sourceIds.length) return fail("The plan has changed. Reload the page and try again.");

    // create_weekly_plan replaces all days in one go or not at all, and never touches a
    // workout somebody has started. As one "week" of up to 84 days it can place each day exactly.
    const { monday, dayNumber, weeks } = planPosition(option.days, from);
    const { data: created, error } = await supabase.rpc("create_weekly_plan", {
      p_name: plan.name, p_assigned_to: person ?? workout.assigned_to, p_start_date: monday, p_weeks: 1, p_today: from,
      p_days: option.days.map(({ date, source }) => {
        const s = source && byId.get(source.id)!;
        return { day: dayNumber(date), category: s?.category ?? "rest", title: s?.title ?? "Rest Day", exercises: s?.workout_exercises ?? [] };
      }),
    });
    if (error) return fail(error);

    // The schedule is right from here on. What is left is tidying: notes, and keeping one plan in the list.
    const newPlan = (created as { plan_id: string }).plan_id;
    const notes = option.days.flatMap(({ date, source }) => {
      const text = source && byId.get(source.id)!.notes;
      return text ? [supabase.from("scheduled_workouts").update({ notes: text }).eq("plan_id", newPlan).eq("scheduled_date", date)] : [];
    });
    const results = await Promise.all(notes);
    if (person) {
      results.push(await supabase.from("workout_plans").update({ weeks }).eq("id", newPlan));
    } else {
      const moved = await supabase.from("scheduled_workouts").update({ plan_id: plan.id }).eq("plan_id", newPlan);
      results.push(moved);
      if (!moved.error) results.push(await supabase.from("workout_plans").delete().eq("id", newPlan));
    }
    for (const r of results) if (r.error) console.error("Tidying up after a plan shift failed", r.error);
  } catch (error) {
    return fail(error);
  }
  revalidatePath("/", "layout");
  return ok(undefined);
}
