import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/types/database";

/** For client components. createBrowserClient returns the same instance each time. */
export const createClient = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
