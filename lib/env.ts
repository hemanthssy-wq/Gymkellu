// NEXT_PUBLIC_ values are safe to show in the browser: the database's own
// security rules decide what they can reach. The secret key is only read in
// lib/supabase/admin.ts, which can never be bundled for the browser.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const isConfigured = /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_KEY.length > 0;
