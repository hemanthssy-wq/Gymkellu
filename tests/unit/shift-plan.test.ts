import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { planPosition, shiftedTitle, shiftOptions, shiftTargets } from "@/lib/shift-plan";
import type { ScheduledWorkout } from "@/types";

const WED = "2026-12-30";
const PPL = ["push", "pull", "legs", "rest", "push", "pull", "legs"] as const;
const PLAN = { start_date: "2026-12-28", weeks: 4 };

let id = 0;
const workout = (date: string, category: ScheduledWorkout["category"], more: Partial<ScheduledWorkout> = {}): ScheduledWorkout =>
  ({ id: `w${++id}`, scheduled_date: date, assigned_to: null, category, title: category, plan_id: "plan", workout_sessions: [], ...more });
/** The template as the app adds it: days before `from` are left out. */
const ppl = (weeks: number, from = WED) => Array.from({ length: weeks * 7 }, (_, i) => workout(addDays(PLAN.start_date, i), PPL[i % 7]))
  .filter((w) => w.scheduled_date >= from);
const names = (days: { source: ScheduledWorkout | null }[]) => days.map((d) => shiftedTitle(d.source));
const started = (user: string) => [{ id: "s", user_id: user, status: "in_progress" as const }];

function shift(schedule: ScheduledWorkout[], key: string, { plan = PLAN, person = null, date = WED }: { plan?: typeof PLAN; person?: string | null; date?: string } = {}) {
  const target = schedule.find((w) => w.scheduled_date === date && w.plan_id === "plan")!;
  return shiftOptions(target, plan, schedule, person).find((o) => o.key === key)!.days;
}

describe("changing a day", () => {
  it("makes Wednesday push, and the rest follows with its rest day to the end of the plan", () => {
    const days = shift(ppl(4), "push:push");
    expect(names(days).slice(0, 8)).toEqual(["push", "pull", "legs", "Rest Day", "push", "pull", "legs", "push"]);
    expect(days[0].date).toBe(WED);
    expect(days.at(-1)!.date).toBe("2027-01-24");
    names(days).forEach((name, i) => expect(name).toBe(names(days)[i % 7]));
  });
  it("offers each other workout once", () => {
    const schedule = ppl(4);
    expect(shiftOptions(schedule[0], PLAN, schedule, null).map((o) => o.key)).toEqual(["rest", "push:push", "pull:pull"]);
  });
  it("works in the last, partly filled week", () => {
    expect(names(shift(ppl(1), "push:push", { plan: { ...PLAN, weeks: 1 } }))).toEqual(["push", "pull", "legs", "Rest Day", "push"]);
  });
  it("gives the same order when it is changed again", () => {
    const again = shift(ppl(4), "push:push").map((d) => workout(d.date, d.source?.category ?? "rest"));
    expect(names(shift(again, "push:push", { date: "2027-01-05" })).slice(0, 7)).toEqual(["push", "pull", "legs", "Rest Day", "push", "pull", "legs"]);
  });
  it("keeps the order on every weekday, in a plan made that same day", () => {
    for (let i = 0; i < 7; i++) {
      const date = addDays(PLAN.start_date, i);
      const schedule = ppl(2, date);
      const [key, order] = PPL[i] === "push"
        ? ["legs:legs", ["legs", "Rest Day", "push", "pull", "legs", "push", "pull"]]
        : ["push:push", ["push", "pull", "legs", "Rest Day", "push", "pull", "legs"]];
      expect(names(shift(schedule, key as string, { plan: { ...PLAN, weeks: 2 }, date })).slice(0, 7), date).toEqual(order);
    }
  });
  it("treats weekdays without a workout as rest days", () => {
    const plan = { ...PLAN, weeks: 2 };
    const schedule = [0, 2, 4, 7, 9, 11].map((n, i) => workout(addDays(PLAN.start_date, n), (["push", "pull", "legs"] as const)[i % 3]));
    expect(names(shift(schedule, "legs:legs", { plan })).slice(0, 7)).toEqual(["legs", "Rest Day", "Rest Day", "push", "Rest Day", "pull", "Rest Day"]);
  });
  it("leaves started days and separate workouts alone", () => {
    const schedule = ppl(4);
    schedule[1].workout_sessions = started("friend");
    schedule[3] = workout(schedule[3].scheduled_date, "cardio", { plan_id: null });
    const dates = shift(schedule, "push:push").map((d) => d.date);
    expect(dates).not.toContain("2026-12-31");
    expect(dates).not.toContain("2027-01-02");
    // A copy for me doesn't care that a friend has started.
    expect(shift(schedule, "push:push", { person: "me" }).map((d) => d.date)).toContain("2026-12-31");
  });
  it("only offers people the change can be for", () => {
    const [today, ...later] = ppl(4);
    const admin = { id: "me", role: "admin" as const };
    expect(shiftTargets(today, later, admin, ["me"])).toEqual([null]);
    expect(shiftTargets(today, later, admin, ["me", "friend"])).toEqual([null, "me", "friend"]);
    expect(shiftTargets({ ...today, workout_sessions: started("friend") }, later, admin, ["me", "friend"])).toEqual(["me"]);
    expect(shiftTargets({ ...today, assigned_to: "me" }, later, admin, ["me", "friend"])).toEqual([null]);
    expect(shiftTargets(today, [workout(WED, "cardio", { assigned_to: "friend" })], admin, ["me", "friend"])).toEqual([null, "me"]);
  });
  it("lets members change only their own days", () => {
    const [today, ...later] = ppl(4);
    const targets = (w: ScheduledWorkout) => shiftTargets(w, later, { id: "me", role: "member" }, ["me", "friend"]);
    expect(targets(today)).toEqual(["me"]);
    expect(targets({ ...today, assigned_to: "me" })).toEqual([null]);
    expect(targets({ ...today, assigned_to: "friend" })).toEqual([]);
    expect(targets({ ...today, workout_sessions: started("me") })).toEqual([]);
  });
  it("counts days from the Monday of the first week", () => {
    const { monday, dayNumber, weeks } = planPosition(shift(ppl(4), "push:push"), WED);
    expect([monday, dayNumber(WED), weeks]).toEqual(["2026-12-28", 2, 4]);
  });
});
