import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import type { Database } from "@/types/database";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const PASSWORD = "correct-horse-9";
export const PEOPLE = {
  admin: { name: "Asha Rao", email: "asha@example.com" },
  member: { name: "Ben Ortiz", email: "ben@example.com" },
  third: { name: "Chloe Kim", email: "chloe@example.com" },
  outsider: { name: "Olga Out", email: "olga@example.com" },
};

export const service = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, options);
export const newClient = () => createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, options);

type Result = { data: unknown; error: { message: string } | null };
export function must<R extends Result>(result: R) {
  if (result.error) throw new Error(result.error.message);
  return result.data as Extract<R, { error: null }>["data"];
}

export async function reset() {
  must(await service.from("workout_sessions").delete().not("id", "is", null));
  must(await service.from("scheduled_workouts").delete().not("id", "is", null));
  must(await service.from("workout_plans").delete().not("id", "is", null));
  for (const user of must(await service.auth.admin.listUsers()).users) must(await service.auth.admin.deleteUser(user.id));
}

export async function createPerson(who: keyof typeof PEOPLE, role: "admin" | "member" | null) {
  const { name, email } = PEOPLE[who];
  const { user } = must(await service.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { display_name: name } }));
  if (role) {
    const group = must(await service.from("groups").select("id").single());
    must(await service.from("group_members").insert({ group_id: group.id, user_id: user!.id, role }).select());
  }
  return user!.id;
}

export async function clientFor(who: keyof typeof PEOPLE) {
  const client = newClient();
  must(await client.auth.signInWithPassword({ email: PEOPLE[who].email, password: PASSWORD }));
  return client;
}

export async function logIn(page: Page, who: keyof typeof PEOPLE, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(PEOPLE[who].email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hi,");
}
