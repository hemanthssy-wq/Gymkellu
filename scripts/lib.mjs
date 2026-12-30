import { createClient } from "@supabase/supabase-js";

export function connect() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    stop("Fill in NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function stop(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

/** Returns the data, or stops with a readable explanation. */
export function must({ data, error }, doing) {
  if (!error) return data;
  if (error.code === "PGRST205" || error.code === "42P01") {
    stop("The database tables don't exist yet. Run supabase/setup.sql in Supabase's SQL Editor first.");
  }
  if (/fetch failed/i.test(error.message)) stop("Can't reach Supabase. Check NEXT_PUBLIC_SUPABASE_URL and your internet connection.");
  if (error.status === 401 || /invalid api key/i.test(error.message)) stop("Supabase rejected the secret key. Copy SUPABASE_SECRET_KEY again.");
  return stop(`${doing} failed: ${error.message}`);
}
