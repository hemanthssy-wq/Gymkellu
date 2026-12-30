import "server-only";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types";

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });

export const fail = (error: unknown): { ok: false; error: string } => ({
  ok: false,
  error: typeof error === "string" ? error : friendlyError(error),
});

/** Asks the database, not the page, whether the caller is an admin. */
export async function requireAdmin() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_admin");
  if (error) throw error;
  if (!data) throw { code: "42501" };
  return supabase;
}
