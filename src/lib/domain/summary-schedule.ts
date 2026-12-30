/**
 * Decides which summary emails are due on a date. Pure functions: the caller
 * passes today's date in Mexico as a `YYYY-MM-DD` string.
 *
 * @see BR-09, BR-10
 * @see SPEC 10, "Domain functions"
 */
import { addDays, getPeriod, type BirthdayPeriod } from "./birthday-period";

/** The two summaries, named as their `email_type` in the database. */
export type SummaryType = "weekly" | "monthly";

/** A summary that must be sent, with the full week or month it covers. */
export type DueSummary = { type: SummaryType; period: BirthdayPeriod };

/** Days after the first one on which a summary that was not sent is tried again. */
const EXTRA_ATTEMPT_DAYS = 2;

/**
 * Checks whether a date is one of the days on which a period's summary is sent.
 *
 * @param today - The date to check.
 * @param period - The period that contains it.
 * @returns True on the first day of the period and on the extra attempt days.
 */
function isSendingDay(today: string, period: BirthdayPeriod): boolean {
  // YYYY-MM-DD strings sort in date order.
  return today <= addDays(period.from, EXTRA_ATTEMPT_DAYS);
}

/**
 * Lists the summaries due on a date: the monthly one on days 1 to 3, and the
 * weekly one from Monday to Wednesday. It does not know what was already sent.
 *
 * @param today - Today's date in Mexico, as `YYYY-MM-DD`.
 * @returns The due summaries, monthly first, or an empty list.
 * @example
 * dueSummaries("2026-12-30")
 * // [{ type: "weekly", period: { from: "2026-12-28", to: "2027-01-03" } }]
 * @see BR-09, BR-10
 */
export function dueSummaries(today: string): DueSummary[] {
  const summaries: DueSummary[] = [
    { type: "monthly", period: getPeriod("month", today) },
    { type: "weekly", period: getPeriod("week", today) },
  ];
  return summaries.filter(({ period }) => isSendingDay(today, period));
}
