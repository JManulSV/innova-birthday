/**
 * Data access for the holiday calendar (`holidays`, SPEC 12). Runs as the
 * signed-in user under RLS, so callers must check the session first (pages and
 * Server Actions do this with `requireUser()`).
 *
 * @see SPEC 12, "Data access"
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/db/database.types";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";

/** Kind of a holiday: official (law) or company (added by the administrator). */
export type HolidayKind = "official" | "company";

/** One holiday, as the calendar shows it. */
export type Holiday = { date: string; name: string; kind: HolidayKind };

/**
 * Reads the holidays between two dates, both included, in date order.
 *
 * @param period - The first and last date, as `YYYY-MM-DD`.
 * @param db - Supabase client to read with; the signed-in user's session when
 *   not given. The scheduled task passes the service role client (SPEC 13).
 * @returns The holidays of the period, sorted by date; empty when there are none.
 * @throws The Supabase error when the query fails.
 * @example
 * listHolidays({ from: "2027-01-01", to: "2027-12-31" })
 */
export async function listHolidays(
  period: {
    from: string;
    to: string;
  },
  db?: SupabaseClient<Database>,
): Promise<Holiday[]> {
  const supabase = db ?? (await createSupabaseServerClient());
  const { data, error } = await supabase
    .from("holidays")
    .select("date, name, kind")
    .gte("date", period.from)
    .lte("date", period.to)
    .order("date", { ascending: true });
  if (error) throw error;

  return data;
}

/**
 * Reads one holiday by its date.
 *
 * @param date - The date as `YYYY-MM-DD`.
 * @returns The holiday, or `null` when that date has none.
 * @throws The Supabase error when the query fails.
 */
export async function getHoliday(date: string): Promise<Holiday | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("holidays")
    .select("date, name, kind")
    .eq("date", date)
    .maybeSingle();
  if (error) throw error;

  return data;
}

/**
 * Tells which of the given years already have at least one official holiday.
 *
 * @param years - The years to check, such as `[2027, 2028]`.
 * @returns The years, among these, that have an official holiday.
 * @throws The Supabase error when the query fails.
 */
export async function listOfficialYears(years: number[]): Promise<Set<number>> {
  const loaded = new Set<number>();
  if (years.length === 0) return loaded;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("holidays")
    .select("date")
    .eq("kind", "official")
    .gte("date", `${Math.min(...years)}-01-01`)
    .lte("date", `${Math.max(...years)}-12-31`);
  if (error) throw error;

  for (const row of data) loaded.add(Number(row.date.slice(0, 4)));
  return new Set(years.filter((year) => loaded.has(year)));
}

/**
 * Saves holidays in one statement. A date that already has a holiday keeps
 * its current row and is not counted.
 *
 * @param rows - The holidays to save.
 * @returns How many rows were inserted.
 * @throws The Supabase error when the insert fails.
 */
export async function insertHolidays(rows: Holiday[]): Promise<number> {
  if (rows.length === 0) return 0;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("holidays")
    .upsert(rows, { onConflict: "date", ignoreDuplicates: true })
    .select("date");
  if (error) throw error;

  return data.length;
}

/**
 * Changes a holiday's date, name and kind. Moving it onto a date that already
 * has a holiday changes nothing and returns `duplicate`.
 *
 * @param date - The current date of the holiday.
 * @param input - The new values, with the new date.
 * @returns `{ ok: true }`, or the reason it was not saved.
 * @throws The Supabase error when the update fails for another reason.
 */
export async function updateHoliday(
  date: string,
  input: Holiday,
): Promise<{ ok: true } | { ok: false; reason: "duplicate" | "not_found" }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("holidays")
    .update({ date: input.date, name: input.name, kind: input.kind })
    .eq("date", date)
    .select("date");
  if (error) {
    if (error.code === "23505") return { ok: false, reason: "duplicate" };
    throw error;
  }

  return data.length === 0 ? { ok: false, reason: "not_found" } : { ok: true };
}

/**
 * Deletes one holiday. Only the row goes: a company holiday on an official
 * date is not restored, and nothing else is affected.
 *
 * @param date - The date of the holiday, as `YYYY-MM-DD`.
 * @returns `true` when a row was deleted, `false` when the date had no holiday.
 * @throws The Supabase error when the delete fails.
 */
export async function removeHoliday(date: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("holidays")
    .delete()
    .eq("date", date)
    .select("date");
  if (error) throw error;

  return data.length > 0;
}
