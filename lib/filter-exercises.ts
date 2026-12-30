import type { ExerciseSummary } from "@/types";
import { MUSCLE_LABELS } from "./constants";

export type ExerciseFilters = { query?: string; muscle?: string; equipment?: string; favorites?: Set<string> };

/** Every word has to appear somewhere in the name, muscle group or equipment. */
export function filterExercises(exercises: ExerciseSummary[], { query = "", muscle, equipment, favorites }: ExerciseFilters) {
  const words = query.toLowerCase().replaceAll("-", " ").split(/\s+/).filter(Boolean);
  return exercises.filter((e) => {
    if (muscle && e.muscle_group !== muscle) return false;
    if (equipment && e.equipment !== equipment) return false;
    if (favorites && !favorites.has(e.id)) return false;
    const text = `${e.name} ${MUSCLE_LABELS[e.muscle_group]} ${e.equipment}`.toLowerCase().replaceAll("-", " ");
    return words.every((w) => text.includes(w));
  });
}
