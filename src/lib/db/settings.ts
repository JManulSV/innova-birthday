/**
 * Data access for the settings row (`settings`, SPEC 09). The table has a
 * single row with id 1; no row means no recipient yet. Runs as the signed-in
 * user under RLS, so callers must check the session first (the Server Actions
 * and pages do this with `requireUser()`). `getNotifyEmail` also accepts the
 * service role client, for the scheduled task (SPEC 10).
 *
 * @see SPEC 09, "Data access"
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/db/database.types";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";

/** Id of the only row of `settings`. */
const SETTINGS_ID = 1;

/**
 * Loads the recipient email of the greeting and summary emails.
 *
 * @param db - Supabase client to read with; the signed-in user's session when
 *   not given. The scheduled task passes the service role client (SPEC 10).
 * @returns The email, or `null` when no recipient has been saved yet.
 * @throws The Supabase error when the query fails.
 */
export async function getNotifyEmail(
  db?: SupabaseClient<Database>,
): Promise<string | null> {
  const supabase = db ?? (await createSupabaseServerClient());
  const { data, error } = await supabase
    .from("settings")
    .select("notify_email")
    .eq("id", SETTINGS_ID)
    .maybeSingle();
  if (error) throw error;

  return data?.notify_email ?? null;
}

/**
 * Saves the recipient email, creating the settings row the first time.
 *
 * @param email - The validated email (validate it before calling).
 * @returns Nothing on success.
 * @throws The Supabase error when the write fails.
 */
export async function saveNotifyEmail(email: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("settings")
    .upsert({ id: SETTINGS_ID, notify_email: email });
  if (error) throw error;
}
