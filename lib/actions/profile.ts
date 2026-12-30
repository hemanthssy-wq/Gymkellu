"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AVATAR_BUCKET, REST_OPTIONS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types";
import { fail, ok } from "./shared";

const settings = z.object({
  display_name: z.string().trim().min(1, "Enter your name.").max(40, "Use at most 40 characters."),
  weight_unit: z.enum(["kg", "lb"]),
  default_rest_seconds: z.coerce.number().refine((n) => (REST_OPTIONS as readonly number[]).includes(n)),
});

export async function updateProfile(input: z.input<typeof settings>): Promise<ActionResult> {
  const parsed = settings.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return fail("You are signed out. Sign in again.");
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", auth.claims.sub);
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return ok(undefined);
}

/** Points the profile at a photo the browser just uploaded, and deletes the old one. */
export async function setAvatar(path: string | null): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return fail("You are signed out. Sign in again.");
  const id = auth.claims.sub;
  if (path !== null && !new RegExp(`^${id}/[a-z0-9-]+\\.jpg$`).test(path)) return fail("That photo can't be used.");

  const { data: before } = await supabase.from("profiles").select("avatar_path").eq("id", id).single();
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", id);
  if (error) return fail(error);
  if (before?.avatar_path && before.avatar_path !== path) {
    await supabase.storage.from(AVATAR_BUCKET).remove([before.avatar_path]);
  }
  revalidatePath("/", "layout");
  return ok(undefined);
}
