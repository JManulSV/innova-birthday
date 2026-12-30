/**
 * Data access for the send log (`email_log`, SPEC 09). The screens read as the
 * signed-in user under RLS. Writing uses the service role, because users have
 * no write privilege on the log, and so does the scheduled task (SPEC 10),
 * which has no session.
 *
 * @see SPEC 09, "Data access"
 * @see SPEC 10, "Data access"
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, TablesInsert } from "@/lib/db/database.types";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import type { GreetingSend } from "@/lib/domain/greeting-sends";
import type { SummaryType } from "@/lib/domain/summary-schedule";

/** One row to write to the send log. */
export type EmailLogInsert = TablesInsert<"email_log">;

/**
 * Lists the greeting sends (manual and daily) whose birthday is in a range.
 * Like `listBirthdayClients`, it fails rather than return a cut-off list.
 *
 * @param params.from - First target date included, `YYYY-MM-DD`.
 * @param params.to - Last target date included, `YYYY-MM-DD`.
 * @param params.clientId - Only this client, when given.
 * @param db - Supabase client to read with; the signed-in user's session when
 *   not given. The scheduled task passes the service role client (SPEC 10).
 * @returns The sends in the range.
 * @throws The Supabase error when the query fails, or an error when Supabase
 *   cut the result short.
 */
export async function listGreetingSends(
  params: { from: string; to: string; clientId?: string },
  db?: SupabaseClient<Database>,
): Promise<GreetingSend[]> {
  const supabase = db ?? (await createSupabaseServerClient());
  let query = supabase
    .from("email_log")
    .select("client_id, target_date, status, recipient, sent_at", {
      count: "exact",
    })
    .in("type", ["manual", "daily"])
    .gte("target_date", params.from)
    .lte("target_date", params.to);
  if (params.clientId) query = query.eq("client_id", params.clientId);

  const { data, count, error } = await query;
  if (error) throw error;
  if ((count ?? 0) > data.length) {
    throw new Error(
      `The send log query returned ${data.length} of ${count} rows.`,
    );
  }

  return data.flatMap((row) =>
    row.client_id && row.target_date
      ? [
          {
            clientId: row.client_id,
            targetDate: row.target_date,
            status: row.status,
            recipient: row.recipient,
            sentAt: row.sent_at,
          },
        ]
      : [],
  );
}

/**
 * Checks whether a summary was already sent. Failed attempts do not count. It
 * uses the service role, because only the scheduled task calls it.
 *
 * @param type - The summary, weekly or monthly.
 * @param periodStart - First day of its period, `YYYY-MM-DD`.
 * @returns `true` when the log has a successful send of that summary.
 * @throws The Supabase error when the query fails.
 * @see BR-09, BR-10
 */
export async function hasSentSummary(
  type: SummaryType,
  periodStart: string,
): Promise<boolean> {
  const supabase = createSupabaseAdminClient();
  // At most one row: the unique index refuses a second successful summary.
  const { data, error } = await supabase
    .from("email_log")
    .select("id")
    .eq("type", type)
    .eq("period_start", periodStart)
    .eq("status", "sent")
    .maybeSingle();
  if (error) throw error;

  return data !== null;
}

/**
 * Writes one attempt to the send log, with the service role. It is called only
 * after an email reached Resend.
 *
 * @param row - The attempt: `sent` with its provider id, or `failed` with its error.
 * @returns Nothing on success.
 * @throws The Supabase error when the insert fails.
 */
export async function insertEmailLog(row: EmailLogInsert): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("email_log").insert(row);
  if (error) throw error;
}
