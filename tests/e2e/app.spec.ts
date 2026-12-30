// The whole app in a phone-sized browser, in the order a new group would use it.
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { createPerson, logIn, must, PASSWORD, PEOPLE, reset, service } from "./helpers";

test.describe.configure({ mode: "serial" });

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/screens/${name}.png` });
const nav = (page: Page, label: string) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label }).click();
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });

/** Fails the test if the page scrolls sideways. */
async function fitsScreen(page: Page) {
  // window.innerWidth grows with the overflow on phones, so compare with the real screen width.
  const extra = await page.evaluate(() => document.documentElement.scrollWidth) - page.viewportSize()!.width;
  expect(extra, `sideways scrolling on ${page.url()}`).toBeLessThanOrEqual(0);
}

let memberLink = "";

test.beforeAll(async () => {
  await reset();
  await createPerson("admin", "admin");
});

test.beforeEach(({ page }) => {
  page.on("pageerror", (error) => { throw error; });
});

test("visitors are sent to the login page", async ({ page }) => {
  await page.goto("/group");
  await expect(page).toHaveURL(/\/login\?next=%2Fgroup/);
  await page.getByLabel("Email").fill(PEOPLE.admin.email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "don't match" })).toBeVisible();
  await shot(page, "login");
  await page.getByLabel("Email").fill(PEOPLE.admin.email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/group$/);
});

test("an empty account shows a rest day", async ({ page }) => {
  await logIn(page, "admin");
  await expect(page.getByRole("heading", { name: "Rest day" })).toBeVisible();
  await expect(page.getByText("It's just you so far")).toBeVisible();
  await shot(page, "home-empty");
});

test("the admin invites two friends, and then the group is full", async ({ page }) => {
  await logIn(page, "admin");
  await page.goto("/members");
  for (const who of ["member", "third"] as const) {
    await page.getByLabel("Name").fill(PEOPLE[who].name);
    await page.getByLabel("Email").fill(PEOPLE[who].email);
    await page.getByRole("button", { name: "Create invite link" }).click();
    const link = await page.getByTestId("invite-link").innerText();
    expect(link).toMatch(/^http:\/\/localhost:3000\/auth\/confirm\?token=\w+/);
    if (who === "member") { memberLink = link; await shot(page, "invite"); }
    await page.getByRole("button", { name: "Close" }).click();
  }
  await expect(page.getByText("All 3 places are taken")).toBeVisible();
});

test("a friend opens the invite, picks a password and logs out", async ({ page, request }) => {
  await request.get(memberLink); // What a chat app's link preview does.
  await page.goto(memberLink);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("New password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("New password again").fill("something else");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("don't match")).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("New password again").fill(PASSWORD);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(h1(page)).toHaveText("Hi, Ben");
  await page.goto("/schedule/plans/new");
  await expect(page).toHaveURL(/3000\/$/); // Admins only.
  await nav(page, "Profile");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(memberLink);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("expired or was already used")).toBeVisible();
});

test("the admin makes a shared plan from a template", async ({ page }) => {
  await logIn(page, "admin");
  await nav(page, "Schedule");
  await page.getByRole("link", { name: "New plan" }).click();
  await page.getByRole("button", { name: /^Full body/ }).click();
  await page.getByLabel("Repeat for").selectOption("2");
  // Train every day, so there is something to do whichever day the test runs.
  for (const day of ["Tuesday", "Thursday", "Saturday", "Sunday"]) {
    await page.getByRole("button", { name: new RegExp(`^${day}`) }).click();
    await page.getByRole("button", { name: "Monday", exact: true }).click();
    await page.getByRole("button", { name: `Done with ${day}` }).click();
  }
  await page.getByRole("button", { name: /^Monday/ }).click();
  await shot(page, "plan-builder");
  await fitsScreen(page);
  await page.getByRole("button", { name: "Add to schedule" }).click();
  await expect(page.getByText("added to the schedule")).toBeVisible();
  await expect(page.getByText(/Full Body [ABC]/).first()).toBeVisible();
  await page.waitForTimeout(400); // let the page fade finish
  await shot(page, "schedule-week");
  await page.getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByText("Missed").first()).toBeVisible();
  await shot(page, "schedule-month");
  await fitsScreen(page);
});

test("the admin gives one friend a personal workout", async ({ page }) => {
  await logIn(page, "admin");
  const chloe = must(await service.from("profiles").select("id").eq("display_name", PEOPLE.third.name).single()).id;
  await page.goto(`/schedule/workouts/new?member=${chloe}`);
  await expect(page.getByLabel(/^For/)).toHaveValue(chloe);
  await page.getByLabel("Category").selectOption("cardio");
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("Add at least one exercise")).toBeVisible();
  await page.getByRole("button", { name: "Add exercises" }).click();
  await page.getByLabel("Search exercises").fill("bike");
  await page.getByRole("button", { name: "Add Stationary Bike" }).click();
  await page.getByLabel("Search exercises").fill("plank");
  await page.getByRole("button", { name: "Add Plank" }).click();
  await shot(page, "exercise-picker");
  await page.getByRole("button", { name: "Done (2 chosen)" }).click();
  await page.getByRole("button", { name: "Move Plank up" }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("Personal: Chloe Kim")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Plank" }).first()).toBeVisible();
});

test("a member trains: weights, reps, rest timer, skip, notes and summary", async ({ page, context }) => {
  await logIn(page, "member");
  await shot(page, "home-today");
  await fitsScreen(page);
  await page.getByRole("button", { name: "Start Today's Workout" }).click();
  await expect(page).toHaveURL(/\/workout\//);
  await expect(page.getByText("Exercise 1 of 5")).toBeVisible();

  await page.getByLabel("Set 1 weight in kg").fill("abc");
  await page.getByRole("button", { name: "Set 1 done" }).click();
  await expect(page.getByText("Enter the weight as a number")).toBeVisible();
  await page.getByLabel("Set 1 weight in kg").fill("20");
  await page.getByLabel("Set 1 reps").fill("10");
  await page.getByRole("button", { name: "Set 1 done" }).click();
  await expect(page.getByRole("region", { name: "Rest timer" })).toBeVisible();
  await expect(page.getByLabel("Set 2 weight in kg")).toHaveValue("20");
  await shot(page, "workout");
  await fitsScreen(page);

  // The gym's signal drops: the set is kept and saved once it is back.
  await context.setOffline(true);
  await page.getByLabel("Set 2 reps").fill("8");
  await page.getByRole("button", { name: "Set 2 done" }).click();
  await expect(page.getByText("Offline, kept on this device")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Note for this exercise").fill("Felt strong");
  await page.getByLabel("Note for this exercise").blur();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  // Everything is still there after a reload.
  await page.reload();
  await expect(page.getByRole("button", { name: "Set 2 done" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Set 2 reps")).toHaveValue("8");
  await expect(page.getByLabel("Note for this exercise")).toHaveValue("Felt strong");

  // Exercise page with previous and next, and back again.
  await page.getByRole("button", { name: "How to do it" }).click();
  await page.getByRole("link", { name: "Open the full page" }).click();
  const order = page.getByRole("navigation", { name: "Exercises in this workout" });
  await order.getByRole("link").click();
  await expect(order.getByRole("link")).toHaveCount(2);
  await page.getByRole("link", { name: "Back to workout" }).click();
  await expect(page.getByText("Exercise 2 of 5")).toBeVisible();

  await page.getByRole("button", { name: "Skip", exact: true }).last().click();
  await expect(page.getByText("Exercise 3 of 5")).toBeVisible();
  await page.getByRole("button", { name: "Set 1 done" }).click();
  await page.getByRole("button", { name: "Set 1 done" }).click(); // Undo a mistake.
  await expect(page.getByRole("button", { name: "Set 1 done" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "All exercises" }).click();
  await expect(page.getByText("Skipped")).toBeVisible();
  await shot(page, "workout-list");
  await page.getByRole("listitem").getByRole("button").last().click();
  await page.getByRole("button", { name: "Finish workout" }).click();
  await page.getByLabel(/How did it go/).fill("Short but good");
  await page.getByRole("button", { name: "Save workout" }).click();

  await expect(page.getByText("Workout done")).toBeVisible();
  await expect(page.getByText("360 kg")).toBeVisible(); // 20×10 + 20×8
  await expect(page.getByText("20 kg × 8")).toBeVisible();
  await expect(page.getByLabel(/Your notes/)).toHaveValue("Short but good");
  await expect(page.getByText("Felt strong")).toBeVisible();
  await shot(page, "summary");
  await fitsScreen(page);

  await page.goto("/history");
  await page.getByRole("link", { name: /360 kg/ }).click();
  await expect(page.getByText("20 kg × 10")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("100%").first()).toBeVisible();
});

test("the group page shows everyone's progress", async ({ page }) => {
  await logIn(page, "admin");
  await nav(page, "Group");
  for (const { name } of [PEOPLE.member, PEOPLE.third]) await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText(/Ben Ortiz finished/)).toBeVisible();
  await expect(page.getByText("Short but good")).toHaveCount(0);
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/screens/group.png", fullPage: true });
  await fitsScreen(page);
});

test("search, filters and favorites in the library", async ({ page }) => {
  await logIn(page, "member");
  await nav(page, "Exercises");
  const cards = page.getByRole("main").getByRole("listitem");
  await expect(cards).toHaveCount(84);
  await expect.poll(() => cards.first().locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(512);
  await shot(page, "exercises");
  await fitsScreen(page);
  await page.getByLabel("Muscle group").selectOption("back");
  await page.getByLabel("Equipment").selectOption("Cable machine");
  await expect(cards).toHaveCount(3);
  await page.getByRole("button", { name: "Favorite Lat Pulldown" }).click();
  await expect(page.getByRole("button", { name: "Favorite Lat Pulldown" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: /Lat Pulldown/ }).click();
  await expect(h1(page)).toHaveText("Lat Pulldown");
  const startPicture = page.getByRole("img", { name: "Lat Pulldown: start position" });
  const movementPicture = page.getByRole("img", { name: "Lat Pulldown: movement position" });
  await expect(startPicture).toBeVisible();
  await page.getByRole("button", { name: "Play the Lat Pulldown movement" }).click();
  await expect(movementPicture).toBeVisible();
  await expect(startPicture).toBeVisible(); // It loops.
  await page.getByRole("button", { name: "Pause the Lat Pulldown movement" }).click();
  await expect(page.getByRole("button", { name: "Play the Lat Pulldown movement" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await page.screenshot({ path: "test-results/screens/exercise.png", fullPage: true });
  await page.getByRole("button", { name: "45s" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("timer")).toHaveText(/0:4[2-4]/);
  await page.goBack();
  await expect(cards).toHaveCount(3); // The filters are remembered.
  await page.goto("/exercises?favorites=1");
  await expect(cards).toHaveCount(1);
  await page.getByLabel("Search exercises").fill("zzz");
  await expect(page.getByText("No exercises found")).toBeVisible();
});

test("the admin adds an exercise and manages its pictures", async ({ page }) => {
  await service.from("exercises").delete().eq("slug", "test-press");
  await logIn(page, "admin");
  await page.goto("/exercises/new");
  await page.getByLabel("Name").fill("Test Press");
  await page.getByLabel("Steps").fill("Push\n\nReturn");
  await page.getByRole("button", { name: "Add exercise" }).click();
  await expect(page).toHaveURL(/test-press\/edit/);
  await expect(page.getByRole("button", { name: "Add start picture" })).toBeVisible();

  // A large PNG goes in, a small JPEG comes out.
  const picture = (color: string) => sharp({ create: { width: 3000, height: 2000, channels: 3, background: color } }).png().toBuffer();
  const start = page.getByRole("region", { name: "Start pictures" });
  await start.getByLabel("Add start picture").first().setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await picture("#cc3333") });
  await expect(page.getByText("Picture saved.")).toBeVisible();
  const image = start.locator("img");
  await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1200);
  const first = (await image.getAttribute("src"))!;
  expect((await page.request.get(first)).headers()["content-type"]).toBe("image/jpeg");

  await start.getByLabel("Replace picture").first().setInputFiles({ name: "b.png", mimeType: "image/png", buffer: await picture("#3333cc") });
  await expect(image).not.toHaveAttribute("src", first);
  await expect(image).toHaveCount(1);
  await shot(page, "image-manager");
  await start.getByRole("button", { name: "Move picture" }).click();
  await page.getByLabel("Shows the").selectOption("finish");
  await page.getByRole("dialog").getByRole("button", { name: "Move picture" }).click();
  const finish = page.getByRole("region", { name: "Finish pictures" });
  await expect(finish.locator("img")).toHaveCount(1);
  await finish.getByRole("button", { name: "Delete picture" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(finish.locator("img")).toHaveCount(0);
  await page.goto("/exercises/test-press");
  await expect(page.getByText("No picture yet")).toBeVisible();
  await expect(page.getByText("Return", { exact: true })).toBeVisible();

  await page.goto("/exercises/test-press/edit");
  await page.getByRole("button", { name: "Hide" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hide" }).click();
  await expect(page.getByRole("button", { name: "Show in library" })).toBeVisible();
  await service.from("exercises").delete().eq("slug", "test-press");
});

test("the admin edits one day for all later weeks, then deletes the plan", async ({ page }) => {
  await logIn(page, "admin");
  const monday = new Date(Date.now() + (8 - (new Date().getDay() || 7)) * 86_400_000).toISOString().slice(0, 10);
  await page.goto(`/schedule?date=${monday}`);
  await page.getByRole("main").getByRole("link", { name: /Full Body A/ }).first().click();
  await page.getByRole("link", { name: "Edit or move" }).click();
  await page.getByLabel("Name").fill("Renamed Day");
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(h1(page)).toHaveText("Renamed Day");
  await page.goto("/schedule/plans");
  await page.getByRole("button", { name: "Delete Full body" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No plans yet")).toBeVisible();
});

test("profile: settings, photo and statistics", async ({ page }) => {
  await logIn(page, "member");
  await nav(page, "Profile");
  await page.getByLabel("Weights in").selectOption("lb");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await expect(page.getByText("794 lb").first()).toBeVisible();
  await page.getByLabel("Profile photo").setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: await sharp({ create: { width: 800, height: 600, channels: 3, background: "#77aa22" } }).jpeg().toBuffer() });
  await expect(page.getByText("Photo updated.")).toBeVisible();
  const photo = page.getByRole("button", { name: "Change your photo" }).locator("img");
  await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(320);
  const address = (await photo.getAttribute("src"))!;
  await page.screenshot({ path: "test-results/screens/profile.png", fullPage: true });
  await fitsScreen(page);
  await page.context().clearCookies();
  expect((await page.request.get(address)).headers()["content-type"]).not.toContain("image");
});

test("a password reset email works in another browser", async ({ page, browser }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(PEOPLE.member.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("on its way")).toBeVisible();
  type Mail = { messages: { ID: string; To: { Address: string }[] }[] };
  const inbox = "http://127.0.0.1:54324/api/v1";
  let id = "";
  await expect.poll(async () => {
    const list = (await (await page.request.get(`${inbox}/messages`)).json()) as Mail;
    return (id = list.messages.find((m) => m.To[0].Address === PEOPLE.member.email)?.ID ?? "");
  }).not.toBe("");
  const mail = (await (await page.request.get(`${inbox}/message/${id}`)).json()) as { Text: string };
  const link = mail.Text.match(/https?:\/\/\S+verify\S+/)![0].replace(/[)\]]+$/, "");
  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await expect(other).toHaveURL(/auth\/set-password/);
  await other.getByLabel("New password", { exact: true }).fill("a-brand-new-one");
  await other.getByLabel("New password again").fill("a-brand-new-one");
  await other.getByRole("button", { name: "Save password" }).click();
  await expect(h1(other)).toContainText("Hi, Ben");
});

test("installable, and usable offline without keeping personal pages", async ({ page, context }) => {
  await logIn(page, "admin");
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "Gymkellu", display: "standalone", start_url: "/" });
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  expect(await page.locator('link[rel="apple-touch-startup-image"]').count()).toBeGreaterThan(10);

  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  expect(installabilityErrors.filter((e) => e.errorId !== "in-incognito")).toEqual([]);

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.goto("/exercises/push-up");
  await page.reload();
  await expect.poll(() => page.evaluate(async () => (await (await caches.open("exercise-pictures")).keys()).length)).toBeGreaterThan(0);
  const kept = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (n) => (await (await caches.open(n)).keys()).map((r) => r.url)))).flat());
  for (const url of kept) expect(url).toMatch(/_next\/static|\/icons\/|\/images\/|offline\.html|public\/exercise-images/);
  await context.setOffline(true);
  await page.goto("/group").catch(() => {});
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await context.setOffline(false);
});

for (const [device, width, height] of [["small-phone", 320, 568], ["ipad", 820, 1180], ["desktop", 1440, 900]] as const) {
  test(`every page fits a ${device}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await logIn(page, "admin");
    for (const path of ["/", "/schedule", "/schedule?view=month", "/schedule/plans/new", "/exercises", "/exercises/push-up", "/exercises/push-up/edit", "/group", "/members", "/profile", "/history"]) {
      await page.goto(path);
      await expect(h1(page)).toBeVisible();
      await fitsScreen(page);
    }
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(1);
    await page.goto("/");
    await expect(h1(page)).toBeVisible();
    await shot(page, `home-${device}`);
    await page.goto("/exercises/push-up");
    await shot(page, `exercise-${device}`);
  });
}

test("push, pull, legs ends with any cardio the member picks", async ({ page }) => {
  await logIn(page, "admin");
  const asha = must(await service.from("profiles").select("id").eq("display_name", PEOPLE.admin.name).single()).id;
  await page.goto("/schedule/plans/new");
  await page.getByRole("button", { name: /^Push, pull, legs/ }).click();
  await shot(page, "ppl-week");
  await page.getByLabel(/^For/).selectOption(asha);
  await page.getByLabel("First week").selectOption({ index: 1 });
  await page.getByLabel("Repeat for").selectOption("1");
  await page.getByRole("button", { name: "Add to schedule" }).click();
  await expect(page.getByText("7 days added to the schedule")).toBeVisible();

  const plan = must(await service.from("workout_plans").select("scheduled_workouts(id, scheduled_date)").eq("name", "Push, pull, legs").single());
  const monday = plan.scheduled_workouts.toSorted((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0];
  await page.goto(`/schedule/workouts/${monday.id}`);
  await expect(page.getByText("or any other cardio you like")).toBeVisible();
  await page.getByRole("button", { name: "Start this workout early" }).click();
  await page.getByRole("button", { name: "All exercises" }).click();
  await page.getByRole("listitem").getByRole("button").last().click();
  await expect(page.getByLabel("Set 1 minutes")).toHaveValue("20");
  await page.getByLabel("Which cardio did you do?").selectOption({ label: "Rowing Machine" });
  await expect(page.getByRole("heading", { name: "Rowing Machine" })).toBeVisible();
  await page.getByLabel("Set 1 minutes").fill("22");
  await page.getByRole("button", { name: "Set 1 done" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, "cardio");
  await fitsScreen(page);

  await page.reload();
  await expect(page.getByLabel("Which cardio did you do?")).toHaveValue(/.+/);
  await expect(page.getByRole("heading", { name: "Rowing Machine" })).toBeVisible();
  await page.getByRole("button", { name: "Finish workout" }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("Workout done")).toBeVisible();
  await expect(page.getByRole("link", { name: "Rowing Machine" })).toBeVisible();
  await expect(page.getByText("22 min")).toBeVisible();
  await shot(page, "cardio-summary");
});
