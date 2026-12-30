"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { EXERCISE_BUCKET, MUSCLE_GROUPS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, ImagePosition, MuscleGroup } from "@/types";
import { fail, ok, requireAdmin } from "./shared";

const lines = z.array(z.string().trim().max(500)).max(20).transform((l) => l.filter(Boolean));

const exercise = z
  .object({
    name: z.string().trim().min(2, "Enter a name with at least 2 letters.").max(80, "Use at most 80 characters for the name."),
    muscle_group: z.enum(MUSCLE_GROUPS as [MuscleGroup, ...MuscleGroup[]]),
    secondary_muscles: lines,
    equipment: z.string().trim().min(1, "Enter the equipment, or Bodyweight.").max(60),
    difficulty: z.enum(["beginner", "intermediate", "advanced"]),
    tracking: z.enum(["reps", "time"]),
    description: z.string().trim().max(2000),
    starting_position: z.string().trim().max(2000),
    instructions: lines,
    breathing: z.string().trim().max(1000),
    common_mistakes: lines,
    safety_tips: lines,
    default_sets: z.number("Enter the number of sets.").int().min(1, "Use at least 1 set.").max(20, "Use at most 20 sets."),
    default_reps: z.number().int().min(1, "Use at least 1 rep.").max(200, "Use at most 200 reps.").nullable(),
    default_duration_seconds: z.number().int().min(5, "Use at least 5 seconds.").max(14400, "Use at most 4 hours.").nullable(),
    default_rest_seconds: z.number("Enter the rest time.").int().min(0).max(600, "Rest at most 10 minutes."),
  })
  .refine((e) => (e.tracking === "reps" ? e.default_reps !== null : e.default_duration_seconds !== null),
    "Enter the usual reps, or the usual time for a timed exercise.");
export type ExerciseInput = z.input<typeof exercise>;

const slugify = (name: string) =>
  name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "exercise";

export async function saveExercise(id: string | null, input: ExerciseInput): Promise<ActionResult<{ slug: string }>> {
  const parsed = exercise.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  try {
    const supabase = await requireAdmin();
    // The web address keeps its first name, so old links keep working.
    const { data, error } = id
      ? await supabase.from("exercises").update(parsed.data).eq("id", id).select("slug").single()
      : await supabase.from("exercises").insert({ ...parsed.data, slug: slugify(parsed.data.name) }).select("slug").single();
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok({ slug: data.slug });
  } catch (error) {
    return fail(error);
  }
}

/** Hides an exercise from the library and pickers. Past workouts keep it. */
export async function setExerciseArchived(id: string, archived: boolean): Promise<ActionResult> {
  try {
    const supabase = await requireAdmin();
    const { error } = await supabase.from("exercises").update({ is_archived: archived }).eq("id", id);
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}

export async function toggleFavorite(exerciseId: string, favorite: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return fail("You are signed out. Sign in again.");
  const { error } = favorite
    ? await supabase.from("exercise_favorites").upsert(
        { user_id: auth.claims.sub, exercise_id: exerciseId },
        { onConflict: "user_id,exercise_id", ignoreDuplicates: true })
    : await supabase.from("exercise_favorites").delete().eq("exercise_id", exerciseId);
  if (error) return fail(error);
  revalidatePath("/exercises");
  return ok(undefined);
}

const position = z.enum(["start", "movement", "finish", "extra"]);

/** Records a picture the admin's browser just uploaded to storage. */
export async function addExerciseImage(input: {
  exerciseId: string; path: string; position: ImagePosition; altText: string; replaceId?: string;
}): Promise<ActionResult> {
  if (!position.safeParse(input.position).success || !input.path.startsWith(`${input.exerciseId}/`)) {
    return fail("That picture can't be used.");
  }
  try {
    const supabase = await requireAdmin();
    if (input.replaceId) {
      const { data: old, error: readError } = await supabase
        .from("exercise_images").select("storage_path").eq("id", input.replaceId).single();
      if (readError) throw readError;
      const { error } = await supabase
        .from("exercise_images").update({ storage_path: input.path }).eq("id", input.replaceId);
      if (error) throw error;
      await supabase.storage.from(EXERCISE_BUCKET).remove([old.storage_path]);
    } else {
      const { count } = await supabase
        .from("exercise_images").select("id", { count: "exact", head: true }).eq("exercise_id", input.exerciseId);
      const { error } = await supabase.from("exercise_images").insert({
        exercise_id: input.exerciseId, storage_path: input.path, position: input.position,
        alt_text: input.altText.slice(0, 200), sort_order: count ?? 0,
      });
      if (error) throw error;
    }
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}

/** Changes which position a picture shows, or moves it to another exercise. */
export async function assignExerciseImage(
  id: string, change: { position?: ImagePosition; exercise_id?: string },
): Promise<ActionResult> {
  const parsed = z.object({ position: position.optional(), exercise_id: z.uuid().optional() }).safeParse(change);
  if (!parsed.success) return fail("Choose a position or an exercise.");
  try {
    const supabase = await requireAdmin();
    const { error } = await supabase.from("exercise_images").update(parsed.data).eq("id", id);
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}

export async function deleteExerciseImage(id: string): Promise<ActionResult> {
  try {
    const supabase = await requireAdmin();
    const { data, error } = await supabase
      .from("exercise_images").delete().eq("id", id).select("storage_path").single();
    if (error) throw error;
    await supabase.storage.from(EXERCISE_BUCKET).remove([data.storage_path]);
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}
