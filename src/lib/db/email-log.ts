/**
 * Data access for the send log (`email_log`, SPEC 09). Reading runs as the
 * signed-in user under RLS. Writing uses the service role, because users have
 * no write privilege on the log.
 *
 * @see SPEC 09, "Data access"
 */
import "server-only";

import type { TablesInsert } from "@/lib/db/database.types";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import type { GreetingSend } from "@/lib/domain/greeting-sends";

/** One row to write to the send log. */
export type EmailLogInsert = TablesInsert<"email_log">;

/**
 * Lists the greeting sends (manual and daily) whose birthday is in a range.
 * Like `listBirthdayClients`, it fails rather than return a cut-off list.
 *
 * @param params.from - First target date included, `YYYY-MM-DD`.
 * @param params.to - Last target date included, `YYYY-MM-DD`.
 * @param params.clientId - Only this client, when given.
 * @returns The sends in the range.
 * @throws The Supabase error when the query fails, or an error when Supabase
 *   cut the result short.
 */
export async function listGreetingSends(params: {
  from: string;
  to: string;
  clientId?: string;
}): Promise<GreetingSend[]> {
  const supabase = await createSupabaseServerClient();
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
 * Writes one attempt to the send log. It is the only function that uses the
 * service role, and it is called only after an email reached Resend.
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
