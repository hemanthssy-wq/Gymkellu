import type { ExerciseSummary, WorkoutCategory } from "@/types";
import type { DayDraft } from "./workout-draft";
import { draftExercise } from "./workout-draft";

type TemplateDay = { day: number; category: WorkoutCategory; title: string; slugs: string[] };
export type PlanTemplate = { id: string; name: string; description: string; days: TemplateDay[] };

const PUSH = ["barbell-bench-press", "seated-dumbbell-shoulder-press", "incline-dumbbell-press", "dumbbell-lateral-raise", "triceps-pushdown"];
const PULL = ["lat-pulldown", "barbell-bent-over-row", "seated-cable-row", "cable-face-pull", "barbell-curl", "hammer-curl"];
const LEGS = ["barbell-back-squat", "romanian-deadlift", "leg-press", "lying-leg-curl", "standing-calf-raise"];
const CORE_CARDIO = ["incline-treadmill-walk", "plank", "bicycle-crunch", "dead-bug"];

export const PLAN_TEMPLATES: PlanTemplate[] = [
  {
    id: "ppl", name: "Push, pull, legs", description: "4 days a week, for people who know the main lifts",
    days: [
      { day: 0, category: "push", title: "Push Day", slugs: PUSH },
      { day: 1, category: "pull", title: "Pull Day", slugs: PULL },
      { day: 2, category: "rest", title: "Rest Day", slugs: [] },
      { day: 3, category: "legs", title: "Leg Day", slugs: LEGS },
      { day: 4, category: "core", title: "Core and Cardio", slugs: CORE_CARDIO },
      { day: 5, category: "rest", title: "Rest Day", slugs: [] },
      { day: 6, category: "rest", title: "Rest Day", slugs: [] },
    ],
  },
  {
    id: "full", name: "Full body", description: "3 days a week, a good start for beginners",
    days: [
      { day: 0, category: "full_body", title: "Full Body A", slugs: ["goblet-squat", "dumbbell-bench-press", "seated-cable-row", "glute-bridge", "plank"] },
      { day: 1, category: "rest", title: "Rest Day", slugs: [] },
      { day: 2, category: "full_body", title: "Full Body B", slugs: ["leg-press", "lat-pulldown", "seated-dumbbell-shoulder-press", "lying-leg-curl", "dead-bug"] },
      { day: 3, category: "rest", title: "Rest Day", slugs: [] },
      { day: 4, category: "full_body", title: "Full Body C", slugs: ["step-up", "push-up", "single-arm-dumbbell-row", "dumbbell-lateral-raise", "dumbbell-biceps-curl"] },
      { day: 5, category: "rest", title: "Rest Day", slugs: [] },
      { day: 6, category: "rest", title: "Rest Day", slugs: [] },
    ],
  },
  {
    id: "split", name: "Body part split", description: "5 days a week, one or two muscles a day",
    days: [
      { day: 0, category: "chest", title: "Chest and Triceps", slugs: ["barbell-bench-press", "incline-dumbbell-press", "cable-chest-fly", "triceps-pushdown", "overhead-triceps-extension"] },
      { day: 1, category: "back", title: "Back and Biceps", slugs: ["pull-up", "barbell-bent-over-row", "lat-pulldown", "barbell-curl", "hammer-curl"] },
      { day: 2, category: "legs", title: "Legs", slugs: LEGS },
      { day: 3, category: "shoulders", title: "Shoulders", slugs: ["barbell-overhead-press", "dumbbell-lateral-raise", "rear-delt-fly", "cable-face-pull", "barbell-shrug"] },
      { day: 4, category: "cardio", title: "Cardio and Core", slugs: CORE_CARDIO },
      { day: 5, category: "rest", title: "Rest Day", slugs: [] },
      { day: 6, category: "rest", title: "Rest Day", slugs: [] },
    ],
  },
];

/** Fills in a template with the library's usual sets and reps. Hidden exercises are skipped. */
export function applyTemplate(template: PlanTemplate, exercises: ExerciseSummary[]): (DayDraft | null)[] {
  const bySlug = new Map(exercises.map((e) => [e.slug, e]));
  return Array.from({ length: 7 }, (_, day) => {
    const found = template.days.find((d) => d.day === day);
    if (!found) return null;
    return {
      category: found.category,
      title: found.title,
      exercises: found.slugs.flatMap((slug) => (bySlug.has(slug) ? [draftExercise(bySlug.get(slug)!)] : [])),
    };
  });
}
