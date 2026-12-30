"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CATEGORIES } from "@/lib/constants";
import { isIsoDate, weekdayIndex } from "@/lib/dates";
import { getMember } from "@/lib/data/member";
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
