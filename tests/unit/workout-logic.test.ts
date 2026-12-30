import { describe, expect, it } from "vitest";
import { addDays, addMonths, isIsoDate, startOfWeek, todayIn } from "@/lib/dates";
import { currentStreak, estimateMinutes, statusOf, weeklyTotals, weekProgress, workoutsFor } from "@/lib/workout-logic";
import type { ScheduledWorkout } from "@/types";

const ME = "me";
const FRIEND = "friend";
const TODAY = "2026-12-30"; // a Wednesday

let id = 0;
function workout(date: string, { to = null, category = "push", done = [], active = [] }: {
  to?: string | null; category?: ScheduledWorkout["category"]; done?: string[]; active?: string[];
} = {}): ScheduledWorkout {
  return {
    id: `w${++id}`, scheduled_date: date, assigned_to: to, category, title: category, plan_id: null,
    workout_sessions: [
      ...done.map((u) => ({ id: `s-${u}-${id}`, user_id: u, status: "completed" as const })),
      ...active.map((u) => ({ id: `s-${u}-${id}`, user_id: u, status: "in_progress" as const })),
    ],
  };
}

describe("dates", () => {
  it("starts weeks on Monday, across years", () => {
    expect(startOfWeek("2026-12-30")).toBe("2026-12-28");
    expect(startOfWeek("2027-01-03")).toBe("2026-12-28");
    expect(startOfWeek("2026-12-28")).toBe("2026-12-28");
  });
  it("adds days and months", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-01");
    expect(addMonths("2026-01-31", -1)).toBe("2025-12-01");
  });
  it("knows that today depends on where you are", () => {
    const evening = new Date("2026-12-30T20:00:00Z");
    expect(todayIn("UTC", evening)).toBe("2026-12-30");
    expect(todayIn("Asia/Kolkata", evening)).toBe("2026-12-31");
  });
  it("rejects dates that don't exist", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("30-12-2026")).toBe(false);
  });
});

describe("workoutsFor", () => {
  it("uses the personal workout instead of the shared one, only for that person", () => {
    const shared = workout(TODAY);
    const personal = workout(TODAY, { to: ME });
    expect(workoutsFor(ME, [shared, personal]).get(TODAY)).toBe(personal);
    expect(workoutsFor(ME, [personal, shared]).get(TODAY)).toBe(personal);
    expect(workoutsFor(FRIEND, [shared, personal]).get(TODAY)).toBe(shared);
  });
  it("keeps the shared workout once it was trained", () => {
    const shared = workout(TODAY, { done: [ME] });
    expect(workoutsFor(ME, [shared, workout(TODAY, { to: ME })]).get(TODAY)).toBe(shared);
  });
});

describe("statusOf", () => {
  it.each([
    [workout("2026-12-29"), "missed"], [workout(TODAY), "today"], [workout("2026-12-31"), "upcoming"],
    [workout("2026-12-29", { done: [ME] }), "completed"], [workout(TODAY, { active: [ME] }), "in_progress"],
    [workout("2026-12-29", { done: [FRIEND] }), "missed"], [workout("2026-12-29", { category: "rest" }), "rest"],
  ])("case %#", (w, expected) => expect(statusOf(w, ME, TODAY)).toBe(expected));
});

describe("currentStreak", () => {
  it("skips rest days, ignores an open today, and stops at a miss", () => {
    const schedule = [
      workout("2026-12-24"),
      workout("2026-12-25", { done: [ME] }),
      workout("2026-12-26", { category: "rest" }),
      workout("2026-12-28", { done: [ME] }),
      workout(TODAY),
      workout("2026-12-31"),
    ];
    expect(currentStreak(ME, schedule, TODAY)).toBe(2);
    expect(currentStreak(FRIEND, schedule, TODAY)).toBe(0);
  });
  it("counts today once it is done", () => {
    expect(currentStreak(ME, [workout("2026-12-29", { done: [ME] }), workout(TODAY, { done: [ME] })], TODAY)).toBe(2);
  });
});

describe("weekly numbers", () => {
  it("leaves rest days out of the plan", () => {
    const schedule = [workout("2026-12-28", { done: [ME] }), workout("2026-12-29", { category: "rest" }), workout(TODAY), workout("2027-01-04")];
    expect(weekProgress(ME, schedule, "2026-12-28")).toEqual({ planned: 2, done: 1, percent: 50 });
    expect(weekProgress(ME, [], "2026-12-28")).toEqual({ planned: 0, done: 0, percent: 0 });
  });
  it("groups by week, oldest first", () => {
    const items = [{ workout_date: "2026-12-27" }, { workout_date: "2026-12-28" }, { workout_date: "2027-01-03" }];
    expect(weeklyTotals(items, "2026-12-28", 2, () => 1)).toEqual([{ monday: "2026-12-21", total: 1 }, { monday: "2026-12-28", total: 2 }]);
  });
  it("estimates a sensible length", () => {
    expect(estimateMinutes([{ sets: 3, reps: 10, duration_seconds: null, rest_seconds: 60 }])).toBe(5);
    expect(estimateMinutes([{ sets: 1, reps: null, duration_seconds: 1200, rest_seconds: 0 }])).toBe(21);
  });
});
