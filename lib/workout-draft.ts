import type { ExerciseSummary, PrescribedExercise, WorkoutCategory } from "@/types";
import { CATEGORY_LABELS } from "./constants";

/** An exercise line being edited. `key` keeps rows apart when one is added twice. */
export type ExerciseDraft = PrescribedExercise & { key: string };
export type DayDraft = { category: WorkoutCategory; title: string; exercises: ExerciseDraft[] };

let counter = 0;
export const nextKey = () => `row-${++counter}`;

export function draftExercise(e: ExerciseSummary): ExerciseDraft {
  return {
    key: nextKey(), exercise_id: e.id, sets: e.default_sets, reps: e.default_reps,
    duration_seconds: e.default_duration_seconds, rest_seconds: e.default_rest_seconds,
  };
}

export const defaultTitle = (category: WorkoutCategory) =>
  ["push", "pull"].includes(category) ? `${CATEGORY_LABELS[category]} Day` : CATEGORY_LABELS[category];

/** Changing the category renames the workout too, unless it has its own name. */
export function withCategory(day: DayDraft, category: WorkoutCategory): DayDraft {
  const untouched = !day.title.trim() || day.title === defaultTitle(day.category);
  return { ...day, category, title: untouched ? defaultTitle(category) : day.title };
}

export const toPayload = (day: DayDraft) => ({
  category: day.category,
  title: day.title,
  exercises: day.category === "rest" ? [] : day.exercises.map(({ exercise_id, sets, reps, duration_seconds, rest_seconds }) =>
    ({ exercise_id, sets, reps, duration_seconds, rest_seconds })),
});
