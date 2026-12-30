/**
 * Supabase client with the service role key (SPEC 09). It skips RLS, so it is
 * used only for the writes that users must not make from the browser (the
 * send log) and for the scheduled task, which has no session (SPEC 10).
 * Server only, and it keeps no session or cookies.
 *
 * @see SPEC 09, "Data access"
 * @see SPEC 10, "Data access"
 */
import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/db/database.types";
import { env } from "@/lib/env";

/**
 * Creates a service role client. Create one per use; it is not shared.
 *
 * @returns A typed client that bypasses RLS.
 */
export function createSupabaseAdminClient(): SupabaseClient<Database> {
  return createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
