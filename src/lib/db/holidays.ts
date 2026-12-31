/**
 * Data access for the holiday calendar (`holidays`, SPEC 12). Runs as the
 * signed-in user under RLS, so callers must check the session first (pages and
 * Server Actions do this with `requireUser()`).
 *
 * @see SPEC 12, "Data access"
 */
import "server-only";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";

/** Kind of a holiday: official (law) or company (added by the administrator). */
export type HolidayKind = "official" | "company";

/** One holiday, as the calendar shows it. */
export type Holiday = { date: string; name: string; kind: HolidayKind };

/**
 * Reads the holidays between two dates, both included, in date order.
 *
 * @param period - The first and last date, as `YYYY-MM-DD`.
 * @returns The holidays of the period, sorted by date; empty when there are none.
 * @throws The Supabase error when the query fails.
 * @example
 * listHolidays({ from: "2027-01-01", to: "2027-12-31" })
 */
export async function listHolidays(period: {
  from: string;
  to: string;
}): Promise<Holiday[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("holidays")
    .select("date, name, kind")
    .gte("date", period.from)
    .lte("date", period.to)
    .order("date", { ascending: true });
  if (error) throw error;

  return data;
}
