import "server-only";
import { sortImages, thumbnailUrl } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";
import type { ExerciseSummary, ExerciseWithImages } from "@/types";

export async function getExercises({ archived = false } = {}): Promise<ExerciseSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .select(
      `id, slug, name, muscle_group, equipment, difficulty, tracking, default_sets, default_reps,
       default_duration_seconds, default_rest_seconds, exercise_images(storage_path, position, sort_order)`,
    )
    .eq("is_archived", archived)
    .order("muscle_group")
    .order("name");
  if (error) throw error;
  return data.map(({ exercise_images, ...e }) => ({ ...e, thumbnail: thumbnailUrl(exercise_images) }));
}

export async function getExercise(slug: string): Promise<ExerciseWithImages | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .select("*, exercise_images(id, storage_path, position, sort_order, alt_text)")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data && { ...data, exercise_images: sortImages(data.exercise_images) };
}

export async function getFavoriteIds(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("exercise_favorites").select("exercise_id");
  if (error) throw error;
  return data.map((f) => f.exercise_id);
}

/** The exercise order of the caller's active workout, for previous and next. */
export async function getSessionOrder(sessionId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("session_exercises")
    .select("sort_order, target_sets, target_reps, target_duration_seconds, rest_seconds, exercises(slug, name)")
    .eq("session_id", sessionId)
    .order("sort_order");
  if (error) throw error;
  return data.map((e) => ({ ...e, slug: e.exercises!.slug, name: e.exercises!.name }));
}
