"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MIN_PASSWORD_LENGTH } from "@/lib/constants";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { siteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types";
import { fail, ok } from "./shared";

const email = z.email("Enter a valid email address.").trim().toLowerCase();

/** Only paths inside this app, never another website. */
function safePath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  const url = new URL(value, "http://app.invalid");
  return url.host === "app.invalid" ? url.pathname + url.search : "/";
}

export async function signIn(_: unknown, form: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ email, password: z.string().min(1, "Enter your password.") })
    .safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return fail(error);
  redirect(safePath(form.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function requestPasswordReset(_: unknown, form: FormData): Promise<ActionResult> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  // The "implicit" flow lets the emailed link work in any browser, for example
  // when it was requested from the installed app but opens in Safari.
  const supabase = createPlainClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${await siteOrigin()}/auth/callback`,
  });
  // Never reveal whether an address has an account; only report rate limits.
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") return fail(error);
  if (error) console.error("Password reset email failed:", error.code, error.message);
  return ok(undefined);
}

/** Uses up a sign-in link made by an admin, after the person pressed Continue. */
export async function confirmLink(_: unknown, form: FormData): Promise<ActionResult> {
  const token = form.get("token");
  if (typeof token !== "string" || !token) return fail("This link is incomplete. Copy the whole link and try again.");
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: token });
  if (error) return fail(error);
  redirect("/auth/set-password");
}

export async function setPassword(_: unknown, form: FormData): Promise<ActionResult> {
  const parsed = z
    .object({
      password: z
        .string()
        .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
        .max(72, "Use at most 72 characters."),
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, "The two passwords don't match.")
    .safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(error);
  // Whoever else was signed in with the old password is signed out.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/");
}
