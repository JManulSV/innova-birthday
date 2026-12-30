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
import { escapeLike } from "@/lib/db/escape-like";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import type { GreetingSend } from "@/lib/domain/greeting-sends";
import type { HistoryRow } from "@/lib/domain/history-entry";
import type { SummaryType } from "@/lib/domain/summary-schedule";
import { getPageRange, getTotalPages } from "@/lib/list-params";

/** One row to write to the send log. */
export type EmailLogInsert = TablesInsert<"email_log">;

/** Filters and page of Historial, as the URL parameters give them. */
export type ListHistoryParams = {
  /** Text of the client name; empty for no search. */
  q: string;
  result: "sent" | "failed" | undefined;
  type: "manual" | "weekly" | "monthly" | undefined;
  /** Requested page, starting at 1. */
  page: number;
};

/** One page of Historial. */
export type HistoryList = {
  rows: HistoryRow[];
  total: number;
  /** The page shown, which is the last one when the requested page is past the end. */
  page: number;
};

/** Columns read for Historial, with the client name joined in. */
const HISTORY_COLUMNS =
  "id, type, status, client_id, target_date, period_start, recipient, error, sent_at, clients(full_name)";

/** Same columns, with an inner join: only attempts of a client that matches. */
const HISTORY_COLUMNS_INNER =
  "id, type, status, client_id, target_date, period_start, recipient, error, sent_at, clients!inner(full_name)";

/**
 * Counts the Historial attempts that match the filters (the page is not used).
 *
 * @param supabase - Client to read with; the signed-in user's session.
 * @param params - Search term, result and type filters.
 * @returns The number of matching rows.
 * @throws The Supabase error when the query fails.
 */
async function countHistory(
  supabase: SupabaseClient<Database>,
  params: ListHistoryParams,
): Promise<number> {
  const term = params.q.trim();
  let query = term
    ? supabase
        .from("email_log")
        .select("id, clients!inner(id)", { count: "exact", head: true })
        .ilike("clients.full_name", `%${escapeLike(term)}%`)
    : supabase.from("email_log").select("id", { count: "exact", head: true });

  if (params.result) query = query.eq("status", params.result);
  if (params.type) query = query.eq("type", params.type);

  const { count, error } = await query;
  if (error) throw error;

  return count ?? 0;
}

/**
 * Loads the attempts of one Historial page, newest first. The order ends with
 * `id`, so rows with the same time keep their place between pages.
 *
 * @param supabase - Client to read with; the signed-in user's session.
 * @param params - Search term, filters and the page to load, already in range.
 * @returns The rows of that page, as {@link HistoryRow} values.
 * @throws The Supabase error when the query fails.
 */
async function fetchHistoryRows(
  supabase: SupabaseClient<Database>,
  params: ListHistoryParams,
): Promise<HistoryRow[]> {
  const term = params.q.trim();
  let query = term
    ? supabase
        .from("email_log")
        .select(HISTORY_COLUMNS_INNER)
        .ilike("clients.full_name", `%${escapeLike(term)}%`)
    : supabase.from("email_log").select(HISTORY_COLUMNS);

  if (params.result) query = query.eq("status", params.result);
  if (params.type) query = query.eq("type", params.type);

  const { from, to } = getPageRange(params.page);
  const { data, error } = await query
    .order("sent_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (error) throw error;

  return data.map((row) => ({
    id: row.id,
    type: row.type,
    status: row.status,
    clientId: row.client_id,
    clientName: row.clients?.full_name ?? null,
    targetDate: row.target_date,
    periodStart: row.period_start,
    recipient: row.recipient,
    error: row.error,
    sentAt: row.sent_at,
  }));
}

/**
 * Lists the attempts of Historial for the signed-in user. The total is counted
 * first and the requested page is clamped to the last one, as in
 * `listClients`.
 *
 * @param params - Search term, result and type filters, and requested page.
 * @returns The rows of the page shown, the total and that page number.
 * @throws The Supabase error when a query fails.
 * @see SPEC 11, "Data access"
 */
export async function listEmailHistory(
  params: ListHistoryParams,
): Promise<HistoryList> {
  const supabase = await createSupabaseServerClient();
  const total = await countHistory(supabase, params);
  const page = Math.min(params.page, getTotalPages(total));
  const rows = await fetchHistoryRows(supabase, { ...params, page });

  return { rows, total, page };
}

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
