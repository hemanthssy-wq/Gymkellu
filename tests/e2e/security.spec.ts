// Talks straight to the database API, as an attacker with a valid login would.
import { expect, test } from "@playwright/test";
import { clientFor, createPerson, must, newClient, reset, service } from "./helpers";

type Client = Awaited<ReturnType<typeof clientFor>>;
let admin: Client, member: Client, third: Client, outsider: Client;
let ids: { admin: string; member: string; third: string; outsider: string };
let exerciseId: string;
const today = new Date().toISOString().slice(0, 10);

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await reset();
  ids = {
    admin: await createPerson("admin", "admin"), member: await createPerson("member", "member"),
    third: await createPerson("third", "member"), outsider: await createPerson("outsider", null),
  };
  [admin, member, third, outsider] = await Promise.all([clientFor("admin"), clientFor("member"), clientFor("third"), clientFor("outsider")]);
  exerciseId = must(await admin.from("exercises").select("id").eq("slug", "push-up").single()).id;
});

const exercises = () => [{ exercise_id: exerciseId, sets: 2, reps: 10, duration_seconds: null, rest_seconds: 30 }];
const save = (client: Client, date: string, to: string | null = null) => client.rpc("save_scheduled_workout", {
  p_id: null, p_assigned_to: to, p_date: date, p_category: "push", p_title: "Push Day", p_notes: "", p_exercises: exercises() });
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

const TABLES = ["profiles", "groups", "group_members", "exercises", "exercise_images", "exercise_favorites", "workout_plans",
  "scheduled_workouts", "workout_exercises", "workout_sessions", "session_exercises", "completed_sets", "workout_notes", "member_totals"] as unknown as "profiles"[];

test("signed-out visitors and non-members see nothing", async () => {
  must(await save(admin, today));
  for (const table of TABLES) {
    const anonymous = await newClient().from(table).select("*").limit(5);
    expect(anonymous.error, `anon ${table}`).not.toBeNull();
    const rows = must(await outsider.from(table).select("*").limit(5));
    expect(rows.filter((r) => !("id" in r) || r.id !== ids.outsider), `outsider ${table}`).toEqual([]);
  }
});

test("nobody can make themselves a member or an admin", async () => {
  const group = must(await admin.from("groups").select("id").single()).id;
  expect((await outsider.from("group_members").insert({ group_id: group, user_id: ids.outsider, role: "admin" })).error).not.toBeNull();
  await member.from("group_members").update({ role: "admin" }).eq("user_id", ids.member);
  await member.from("group_members").delete().eq("user_id", ids.third);
  const rows = must(await service.from("group_members").select("user_id, role"));
  expect(rows).toHaveLength(3);
  expect(rows.filter((r) => r.role === "admin").map((r) => r.user_id)).toEqual([ids.admin]);
});

test("the group is limited to three, and keeps an admin", async () => {
  const group = must(await admin.from("groups").select("id").single()).id;
  expect((await service.from("group_members").insert({ group_id: group, user_id: ids.outsider })).error?.message).toContain("full");
  expect((await admin.from("group_members").update({ role: "member" }).eq("user_id", ids.admin)).error?.message).toContain("at least one admin");
  expect((await admin.from("group_members").delete().eq("user_id", ids.admin)).error?.message).toContain("at least one admin");
});

test("members can't change plans, the schedule or the library", async () => {
  expect((await save(member, day(3))).error?.code).toBe("42501");
  expect((await member.rpc("create_weekly_plan", { p_name: "x", p_assigned_to: null, p_start_date: "2027-01-04", p_weeks: 1, p_today: today, p_days: [] })).error?.code).toBe("42501");
  expect((await member.from("exercises").insert({ slug: "hack", name: "Hack", muscle_group: "chest", default_reps: 1 })).error?.code).toBe("42501");
  expect((await member.from("workout_plans").insert({ group_id: must(await member.from("groups").select("id").single()).id, name: "x", start_date: "2027-01-04" })).error?.code).toBe("42501");
  expect(must(await member.from("exercises").update({ name: "Hacked" }).eq("id", exerciseId).select())).toEqual([]);
  expect(must(await member.from("scheduled_workouts").delete().not("id", "is", null).select())).toEqual([]);
  expect(must(await member.from("exercise_images").delete().not("id", "is", null).select())).toEqual([]);
});

test("members can plan their own days, and nobody else's", async () => {
  const group = must(await member.from("groups").select("id").single()).id;
  const plan = (to: string | null) => member.rpc("create_weekly_plan", {
    p_name: "Mine", p_assigned_to: to as string, p_start_date: "2027-01-04", p_weeks: 1, p_today: "2027-01-04",
    p_days: [{ day: 0, category: "push", title: "Push Day", exercises: exercises() }] });
  must(await plan(ids.member));
  for (const other of [null, ids.third, ids.admin]) expect((await plan(other)).error?.code).toBe("42501");
  const own = must(await member.from("scheduled_workouts").select("id, workout_exercises(id)").eq("assigned_to", ids.member).single());
  expect(own.workout_exercises).toHaveLength(1);

  const theirs = must(await save(admin, "2027-01-05", ids.third));
  const shared = must(await save(admin, "2027-01-06"));
  for (const id of [theirs, shared]) {
    expect(must(await member.from("scheduled_workouts").update({ title: "Hacked" }).eq("id", id).select())).toEqual([]);
    expect(must(await member.from("scheduled_workouts").delete().eq("id", id).select())).toEqual([]);
    expect(must(await member.from("workout_exercises").delete().eq("scheduled_workout_id", id).select())).toEqual([]);
    expect((await member.from("workout_exercises").insert({ scheduled_workout_id: id, ...exercises()[0] })).error?.code).toBe("42501");
  }
  // Their own workout can't be handed to somebody else or to everyone.
  for (const to of [null, ids.third]) {
    expect((await member.from("scheduled_workouts").update({ assigned_to: to }).eq("id", own.id)).error?.code).toBe("42501");
    expect((await member.from("workout_plans").insert({ group_id: group, name: "x", start_date: "2027-01-04", assigned_to: to })).error?.code).toBe("42501");
  }
  expect((await outsider.from("workout_plans").insert({ group_id: group, name: "x", start_date: "2027-01-04", assigned_to: ids.outsider })).error?.code).toBe("42501");
  await service.from("scheduled_workouts").delete().in("id", [own.id, theirs, shared]);
});

test("only admins can upload or delete exercise pictures, and only JPEGs", async () => {
  const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
  const png = new Blob(["x"], { type: "image/png" });
  const path = `${exerciseId}/test.jpg`;
  expect((await member.storage.from("exercise-images").upload(path, jpeg)).error).not.toBeNull();
  expect((await newClient().storage.from("exercise-images").upload(path, jpeg)).error).not.toBeNull();
  expect((await admin.storage.from("exercise-images").upload(path, png)).error).not.toBeNull();
  expect((await admin.storage.from("exercise-images").upload(path, jpeg)).error).toBeNull();
  await member.storage.from("exercise-images").remove([path]);
  expect((await admin.storage.from("exercise-images").download(path)).error).toBeNull();
  expect(must(await admin.storage.from("exercise-images").remove([path]))).toHaveLength(1);
});

test("profile photos: own folder only, and private to the group", async () => {
  const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
  const path = `${ids.member}/me.jpg`;
  expect((await third.storage.from("avatars").upload(path, jpeg)).error).not.toBeNull();
  expect((await member.storage.from("avatars").upload(path, jpeg)).error).toBeNull();
  expect((await third.storage.from("avatars").download(path)).error).toBeNull();
  expect((await outsider.storage.from("avatars").download(path)).error).not.toBeNull();
  expect((await newClient().storage.from("avatars").download(path)).error).not.toBeNull();
  expect((await member.from("profiles").update({ avatar_path: `${ids.third}/x.jpg` }).eq("id", ids.member)).error).not.toBeNull();
  expect(must(await third.from("profiles").update({ display_name: "Hacked" }).eq("id", ids.member).select())).toEqual([]);
  must(await member.storage.from("avatars").remove([path]));
});

test("training records belong to one person", async () => {
  const workout = must(await member.from("scheduled_workouts").select("id").eq("scheduled_date", today).single()).id;
  const session = must(await member.rpc("start_workout", { p_workout: workout, p_date: today }));
  expect(must(await member.rpc("start_workout", { p_workout: workout, p_date: today }))).toBe(session);
  const [line] = must(await member.from("session_exercises").select("id").eq("session_id", session));
  const set = { session_exercise_id: line.id, session_id: session, set_number: 1, weight_kg: 20, reps: 10 };
  expect((await member.from("completed_sets").insert({ ...set, user_id: ids.member })).error).toBeNull();

  for (const intruder of [third, admin]) {
    const self = must(await intruder.auth.getUser()).user!.id;
    // The group sees that the workout exists, but not what was lifted or written.
    expect(must(await intruder.from("workout_sessions").select("id").eq("id", session))).toHaveLength(1);
    expect(must(await intruder.from("completed_sets").select("id").eq("session_id", session))).toEqual([]);
    expect(must(await intruder.from("workout_sessions").update({ title: "Hacked" }).eq("id", session).select())).toEqual([]);
    expect(must(await intruder.from("workout_sessions").delete().eq("id", session).select())).toEqual([]);
    expect((await intruder.from("completed_sets").insert({ ...set, set_number: 2, user_id: ids.member })).error).not.toBeNull();
    expect((await intruder.from("completed_sets").insert({ ...set, set_number: 2, user_id: self })).error).not.toBeNull();
    expect((await intruder.rpc("finish_workout", { p_session: session })).error).not.toBeNull();
  }

  expect((await member.rpc("finish_workout", { p_session: session })).error).toBeNull();
  expect(must(await admin.from("workout_sessions").select("status, sets_completed, total_volume_kg, exercises_completed").eq("id", session).single()))
    .toEqual({ status: "completed", sets_completed: 1, total_volume_kg: 200, exercises_completed: 1 });
  expect((await admin.from("scheduled_workouts").delete().eq("id", workout)).error?.code).toBe("23503");
});

test("personal workouts can only be started by their owner", async () => {
  const personal = must(await save(admin, day(1), ids.third));
  expect((await member.rpc("start_workout", { p_workout: personal, p_date: today })).error?.message).toContain("not assigned to you");
  expect((await save(admin, day(1), ids.third)).error?.code).toBe("23505");
  expect((await save(admin, day(1), ids.outsider)).error).not.toBeNull();
});

test("a removed member loses access at once and can come back", async () => {
  must(await admin.from("group_members").delete().eq("user_id", ids.third).select());
  expect(must(await third.from("exercises").select("id"))).toEqual([]);
  expect(must(await third.from("workout_sessions").select("id"))).toEqual([]);
  const group = must(await admin.from("groups").select("id").single()).id;
  must(await service.from("group_members").insert({ group_id: group, user_id: ids.third }).select());
  expect(must(await third.from("exercises").select("id").limit(1))).toHaveLength(1);
});
