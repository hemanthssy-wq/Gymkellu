// "Change this day": one day becomes something else and the rest of the plan follows.
import { expect, test, type Page } from "@playwright/test";
import { addDays, relativeDay, startOfWeek } from "@/lib/dates";
import { clientFor, createPerson, logIn, must, reset, service } from "./helpers";

test.describe.configure({ mode: "serial" });

const today = new Date().toISOString().slice(0, 10);
const end = addDays(startOfWeek(today), 13);
const planned = ["Push Day", "Pull Day", "Leg Day", "Rest Day", "Push Day", "Pull Day", "Leg Day"][(new Date().getUTCDay() + 6) % 7];
const PUSH_FIRST = ["Push Day", "Pull Day", "Leg Day", "Rest Day", "Push Day", "Pull Day", "Leg Day"];
const LEGS_FIRST = ["Leg Day", "Rest Day", "Push Day", "Pull Day", "Leg Day", "Push Day", "Pull Day"];
// Whatever today is, first make it something else, then change it once more.
const [first, second] = planned === "Push Day" ? [LEGS_FIRST, PUSH_FIRST] : [PUSH_FIRST, LEGS_FIRST];
let ids: { admin: string; member: string };

const rows = async (person: string | null) => {
  const query = service.from("scheduled_workouts").select("id, scheduled_date, title, notes, plan_id, workout_exercises(id)").order("scheduled_date");
  return must(await (person ? query.eq("assigned_to", person) : query.is("assigned_to", null)));
};
const follows = (order: string[], length: number) => Array.from({ length }, (_, i) => order[i % 7]);

async function change(page: Page, title: string, who?: string) {
  await page.getByRole("button", { name: "Change this day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: title }).click();
  if (who) await page.getByLabel("Who is this for?").selectOption({ label: who });
}

test.beforeAll(async () => {
  await reset();
  ids = { admin: await createPerson("admin", "admin"), member: await createPerson("member", "member") };
});

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => { throw error; });
});

test("the admin changes today for everyone from the home page", async ({ page }) => {
  await logIn(page, "admin");
  await page.goto("/schedule/plans/new");
  await page.getByRole("button", { name: /^Push, pull, legs/ }).click();
  await page.getByLabel("Repeat for").selectOption("2");
  await page.getByRole("button", { name: "Add to schedule" }).click();
  await expect(page.getByText("added to the schedule")).toBeVisible();
  const before = await rows(null);
  must(await service.from("scheduled_workouts").update({ notes: "Go slow" }).eq("title", first[0]).select());

  await page.goto("/");
  await change(page, first[0], "Everyone");
  const preview = page.getByRole("list", { name: "New schedule" }).getByRole("listitem");
  const shown = Math.min(7, before.length);
  await expect(preview).toHaveText(follows(first, shown).map((title, i) => `${relativeDay(addDays(today, i), today)}${title}`));
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/screens/shift-preview.png" });
  await page.getByRole("button", { name: "Change schedule" }).click();
  await expect(page.getByText("Schedule changed")).toBeVisible();
  await expect(page.getByRole("heading", { name: first[0] })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/screens/shift-home.png" });

  const after = await rows(null);
  expect(after.map((w) => w.title)).toEqual(follows(first, before.length));
  expect(after.map((w) => w.scheduled_date)).toEqual(before.map((w) => w.scheduled_date));
  expect(after.at(-1)!.scheduled_date).toBe(end);
  for (const w of after) {
    expect(w.workout_exercises.length > 0, w.title).toBe(w.title !== "Rest Day");
    expect(w.notes).toBe(w.title === first[0] ? "Go slow" : "");
  }
  // Still one plan, not one more for every change.
  const plans = must(await service.from("workout_plans").select("id, weeks"));
  expect(plans).toHaveLength(1);
  expect(new Set(after.map((w) => w.plan_id))).toEqual(new Set([plans[0].id]));
  expect(plans[0].weeks).toBe(2);
});

test("a change for one person leaves everyone else's plan alone, started workouts too", async ({ page }) => {
  const shared = await rows(null);
  const ben = await clientFor("member");
  must(await ben.rpc("start_workout", { p_workout: shared[0].id, p_date: today }));

  await logIn(page, "admin");
  await page.goto(`/schedule/workouts/${shared[0].id}`);
  await change(page, second[0]);
  await expect(page.getByText("Only your schedule changes.")).toBeVisible(); // Ben has started, so not "Everyone".
  await page.getByRole("button", { name: "Change schedule" }).click();
  await expect(page).toHaveURL(new RegExp(`/schedule\\?date=${today}&member=${ids.admin}`));
  await expect(page.getByText("Personal").first()).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/screens/shift-week.png" });

  expect((await rows(ids.admin)).map((w) => w.title)).toEqual(follows(second, shared.length));
  expect((await rows(null)).map((w) => [w.id, w.title])).toEqual(shared.map((w) => [w.id, w.title]));
  expect(must(await service.from("workout_plans").select("weeks").eq("assigned_to", ids.admin).single()).weeks).toBe(2);

  // Changing the personal copy again stays in that copy.
  await page.goto("/");
  await change(page, first[0]);
  await expect(page.getByLabel("Who is this for?")).toHaveCount(0);
  await page.getByRole("button", { name: "Change schedule" }).click();
  await expect(page.getByText("Schedule changed")).toBeVisible();
  expect((await rows(ids.admin))[0].title).toBe(first[0]);
  expect(must(await service.from("workout_plans").select("id"))).toHaveLength(2);
});

test("a member changes a day for themselves only", async ({ page }) => {
  const [shared, asha] = [await rows(null), await rows(ids.admin)];
  await logIn(page, "member");
  await page.goto(`/schedule/workouts/${shared[1].id}`);
  await change(page, "Push Day");
  await expect(page.getByText("Only your schedule changes.")).toBeVisible();
  await expect(page.getByLabel("Who is this for?")).toHaveCount(0);
  await page.getByRole("button", { name: "Change schedule" }).click();
  await expect(page.getByText("Schedule changed")).toBeVisible();
  const own = await rows(ids.member);
  expect(own.map((w) => w.title)).toEqual(follows(PUSH_FIRST, shared.length - 1));
  expect(own[0].workout_exercises.length).toBeGreaterThan(0);

  // Once more, now on their own copy.
  await page.goto(`/schedule/workouts/${own[0].id}`);
  await change(page, "Leg Day");
  await page.getByRole("button", { name: "Change schedule" }).click();
  await expect(page.getByText("Schedule changed")).toBeVisible();
  await expect.poll(async () => (await rows(ids.member))[0].title).toBe("Leg Day");
  expect(must(await service.from("workout_plans").select("weeks").eq("assigned_to", ids.member))).toEqual([{ weeks: 2 }]);

  expect(await rows(null)).toEqual(shared);
  expect(await rows(ids.admin)).toEqual(asha);
  // Somebody else's personal day has no button.
  await page.goto(`/schedule/workouts/${asha[1].id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(asha[1].title);
  await expect(page.getByRole("button", { name: "Change this day" })).toHaveCount(0);
});
