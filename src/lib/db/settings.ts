/**
 * Data access for the settings row (`settings`, SPEC 09). The table has a
 * single row with id 1; no row means no recipient yet. Runs as the signed-in
 * user under RLS, so callers must check the session first (the Server Actions
 * and pages do this with `requireUser()`).
 *
 * @see SPEC 09, "Data access"
 */
import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";

/** Id of the only row of `settings`. */
const SETTINGS_ID = 1;

/**
 * Loads the recipient email of the greeting emails.
 *
 * @returns The email, or `null` when no recipient has been saved yet.
 * @throws The Supabase error when the query fails.
 */
export async function getNotifyEmail(): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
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
