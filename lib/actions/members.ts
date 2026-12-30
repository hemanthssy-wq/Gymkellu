"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { friendlyError } from "@/lib/errors";
import { siteOrigin } from "@/lib/site";
import { createAdminClient, hasSecretKey } from "@/lib/supabase/admin";
import type { ActionResult, Role } from "@/types";
import { fail, ok, requireAdmin } from "./shared";

const NO_KEY = "Add SUPABASE_SECRET_KEY to the app's settings first. The README explains how.";
const uuid = z.uuid();

async function makeLink(email: string) {
  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email });
  if (error) throw error;
  return `${await siteOrigin()}/auth/confirm?token=${data.properties.hashed_token}`;
}

/** Creates the account and returns a one-time link for the admin to send on. */
export async function inviteMember(input: { name: string; email: string }): Promise<ActionResult<{ link: string }>> {
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Enter a name.").max(40, "Use at most 40 characters."),
      email: z.email("Enter a valid email address.").trim().toLowerCase(),
    })
    .safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  if (!hasSecretKey()) return fail(NO_KEY);

  try {
    const supabase = await requireAdmin();
    const { data: groupId, error: groupError } = await supabase.rpc("my_group_id");
    if (groupError) throw groupError;

    const admin = createAdminClient();
    let userId: string;
    const created = await admin.auth.admin.createUser({
      email: parsed.data.email,
      email_confirm: true,
      user_metadata: { display_name: parsed.data.name },
    });
    if (created.error?.code === "email_exists") {
      // Somebody who was removed earlier and is now welcome again.
      const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
      if (error) throw error;
      const existing = data.users.find((u) => u.email === parsed.data.email);
      if (!existing) throw created.error;
      userId = existing.id;
    } else if (created.error) {
      throw created.error;
    } else {
      userId = created.data.user.id;
    }

    const { error } = await admin.from("group_members").insert({ group_id: groupId, user_id: userId });
    if (error) {
      if (created.data.user) await admin.auth.admin.deleteUser(userId);
      return fail(error.code === "23505" ? "That person is already a member." : friendlyError(error));
    }
    const link = await makeLink(parsed.data.email);
    revalidatePath("/", "layout");
    return ok({ link });
  } catch (error) {
    return fail(error);
  }
}

/** A fresh one-time link, for an expired invite or a forgotten password. */
export async function createSignInLink(userId: string): Promise<ActionResult<{ link: string }>> {
  if (!uuid.safeParse(userId).success) return fail("Choose a member first.");
  if (!hasSecretKey()) return fail(NO_KEY);
  try {
    const supabase = await requireAdmin();
    // Goes through row level security, so only the admin's own group is visible.
    const { data: member } = await supabase.from("group_members").select("user_id").eq("user_id", userId).maybeSingle();
    if (!member) return fail("That person is not in your group.");
    const { data, error } = await createAdminClient().auth.admin.getUserById(userId);
    if (error) throw error;
    return ok({ link: await makeLink(data.user.email!) });
  } catch (error) {
    return fail(error);
  }
}

export async function changeRole(userId: string, role: Role): Promise<ActionResult> {
  if (!uuid.safeParse(userId).success || !["admin", "member"].includes(role)) return fail("Choose a member first.");
  try {
    const supabase = await requireAdmin();
    const { error } = await supabase.from("group_members").update({ role }).eq("user_id", userId);
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}

/** Takes away access at once. Their account and history stay, so they can be invited back. */
export async function removeMember(userId: string): Promise<ActionResult> {
  if (!uuid.safeParse(userId).success) return fail("Choose a member first.");
  try {
    const supabase = await requireAdmin();
    const { error } = await supabase.from("group_members").delete().eq("user_id", userId);
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}
