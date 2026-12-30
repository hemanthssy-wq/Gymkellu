import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/types/database";

export const hasSecretKey = () => Boolean(process.env.SUPABASE_SECRET_KEY);

/**
 * Bypasses row level security. Only for inviting members and making sign-in
 * links, and only after requireAdmin() has checked who is asking.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set.");
  return createClient<Database>(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
