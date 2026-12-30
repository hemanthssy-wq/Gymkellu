import { describe, expect, it } from "vitest";
import type { SessionExercise } from "@/lib/data/workouts";
import { applyTemplate, PLAN_TEMPLATES } from "@/lib/plan-templates";
import { applyUnsent, isCardioBlock, withChoice } from "@/lib/workout-player";
import type { ExerciseSummary } from "@/types";

const exercise = (slug: string, muscle_group: string) => ({
  id: slug, slug, name: slug, muscle_group, default_sets: 3, default_reps: 10, default_duration_seconds: null, default_rest_seconds: 60,
}) as ExerciseSummary;
const ppl = PLAN_TEMPLATES.find((t) => t.id === "ppl")!;
const lifts = [...new Set(ppl.days.flatMap((d) => d.slugs))].map((slug) => exercise(slug, "chest"));

describe("push, pull, legs", () => {
  it("runs push, pull, legs, rest, push, pull, legs", () => {
    const week = applyTemplate(ppl, lifts);
    expect(week.map((d) => d!.category)).toEqual(["push", "pull", "legs", "rest", "push", "pull", "legs"]);
  });
  it.each(["incline-treadmill-walk", "stationary-bike"])("ends every training day with 20 minutes of cardio (%s)", (slug) => {
    for (const day of applyTemplate(ppl, [...lifts, exercise(slug, "cardio")])) {
      if (day!.category === "rest") expect(day!.exercises).toEqual([]);
      else expect(day!.exercises.at(-1)).toMatchObject({ exercise_id: slug, sets: 1, reps: null, duration_seconds: 1200 });
    }
  });
});

describe("choosing cardio", () => {
  const walk = { id: "e1", exercise_id: "walk", exercises: { name: "Walk" }, target_duration_seconds: 1200 } as unknown as SessionExercise;
  const bike = { id: "bike", name: "Bike" } as unknown as Parameters<typeof withChoice>[2][number];
  it("only applies to longer cardio", () => {
    expect(isCardioBlock("cardio", 1200)).toBe(true);
    expect(isCardioBlock("cardio", 60)).toBe(false);
    expect(isCardioBlock("core", 1200)).toBe(false);
  });
  it("shows the chosen cardio, also when the choice has not been sent yet", () => {
    const start = [{ id: "e1", exerciseId: "walk", skipped: false, note: "", rows: [] }];
    const [next] = applyUnsent(start, [walk], [{ type: "exercise", exerciseId: "e1", choiceId: "bike" }], "kg");
    expect(withChoice(walk, next.exerciseId, [bike])).toMatchObject({ exercise_id: "bike", exercises: { name: "Bike" }, target_duration_seconds: 1200 });
    expect(withChoice(walk, "walk", [bike])).toBe(walk);
  });
});
