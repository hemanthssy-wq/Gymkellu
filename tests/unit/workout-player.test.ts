import { describe, expect, it } from "vitest";
import type { SessionExercise } from "@/lib/data/workouts";
import { filterExercises } from "@/lib/filter-exercises";
import { fromKg, toKg } from "@/lib/units";
import { applyUnsent, initialRows, playerProgress, toChange } from "@/lib/workout-player";
import type { ExerciseSummary } from "@/types";

const lift = { id: "e1", target_sets: 3, target_reps: 10, target_duration_seconds: null, completed_sets: [] } as unknown as SessionExercise;
const plank = { ...lift, target_reps: null, target_duration_seconds: 45 } as SessionExercise;
const run = { ...lift, target_sets: 1, target_reps: null, target_duration_seconds: 1200 } as SessionExercise;
const row = (weight: string, amount: string) => ({ weight, amount, done: false });

describe("units", () => {
  it("survives a round trip in pounds", () => {
    for (const lb of [2.5, 45, 135, 225, 312.5]) expect(fromKg(toKg(lb, "lb"), "lb")).toBe(lb);
  });
});

describe("initialRows", () => {
  it("suggests last time's weights and this workout's target", () => {
    const last = { exerciseId: "x", date: "2026-12-20", sets: [
      { set_number: 1, weight_kg: 50, reps: 10, duration_seconds: null }, { set_number: 2, weight_kg: 55, reps: 8, duration_seconds: null }] };
    expect(initialRows(lift, last, "kg").map((r) => r.weight)).toEqual(["50", "55", "55"]);
    expect(initialRows(lift, undefined, "kg")).toEqual([row("", "10"), row("", "10"), row("", "10")]);
  });
  it("shows long efforts in minutes", () => {
    expect(initialRows(run, undefined, "kg")[0].amount).toBe("20");
    expect(initialRows(plank, undefined, "kg")[0].amount).toBe("45");
  });
});

describe("toChange", () => {
  it("reads weights with a comma and converts pounds", () => {
    expect(toChange(lift, row("62,5", "8"), 1, "kg")).toMatchObject({ weight_kg: 62.5, reps: 8, duration_seconds: null });
    expect(toChange(lift, row("100", "8"), 1, "lb")).toMatchObject({ weight_kg: 45.36 });
  });
  it("allows bodyweight and turns minutes into seconds", () => {
    expect(toChange(lift, row("", "12"), 2, "kg")).toMatchObject({ weight_kg: null, setNumber: 2 });
    expect(toChange(run, row("", "22.5"), 1, "kg")).toMatchObject({ duration_seconds: 1350, reps: null });
  });
  it.each([["", ""], ["", "0"], ["", "8.5"], ["abc", "8"], ["-5", "8"], ["5000", "8"]])("refuses weight %j with reps %j", (w, r) => {
    expect(typeof toChange(lift, row(w, r), 1, "kg")).toBe("string");
  });
});

describe("applyUnsent and progress", () => {
  it("puts unsent sets back and leaves skipped exercises out of the total", () => {
    const start = [
      { id: "e1", exerciseId: "x1", skipped: false, note: "", rows: [row("", "10"), row("", "10")] },
      { id: "e2", exerciseId: "x2", skipped: true, note: "", rows: [row("", "10")] },
    ];
    const next = applyUnsent(start, [lift, lift], [
      { type: "set", exerciseId: "e1", setNumber: 1, weight_kg: 40, reps: 9, duration_seconds: null },
      { type: "note", exerciseId: "e1", body: "Felt good" },
    ], "kg");
    expect(next[0]).toMatchObject({ note: "Felt good", rows: [{ weight: "40", amount: "9", done: true }, { done: false }] });
    expect(playerProgress(next)).toEqual({ done: 1, total: 2, percent: 50 });
  });
});

describe("filterExercises", () => {
  const list = [
    { id: "1", name: "Push-Up", muscle_group: "chest", equipment: "Bodyweight" },
    { id: "2", name: "Cable Curl", muscle_group: "biceps", equipment: "Cable machine" },
  ] as ExerciseSummary[];
  const names = (f: Parameters<typeof filterExercises>[1]) => filterExercises(list, f).map((e) => e.id);
  it("matches words in any order and ignores hyphens", () => {
    expect(names({ query: "push up" })).toEqual(["1"]);
    expect(names({ query: "curl cable" })).toEqual(["2"]);
    expect(names({ query: "biceps" })).toEqual(["2"]);
    expect(names({ query: "" })).toEqual(["1", "2"]);
  });
  it("combines filters", () => {
    expect(names({ muscle: "chest", equipment: "Cable machine" })).toEqual([]);
    expect(names({ favorites: new Set(["2"]) })).toEqual(["2"]);
  });
});
