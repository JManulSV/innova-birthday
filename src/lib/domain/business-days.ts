/**
 * Business days and daily coverage (BR-01 and BR-03). Pure functions; dates are
 * `YYYY-MM-DD` strings in the Mexico City calendar, and holidays are passed in
 * as a set of such strings.
 *
 * @see SPEC 12, "Domain functions"
 * @see docs/business-rules.md#br-01-business-day
 * @see docs/business-rules.md#br-03-daily-coverage
 */
import { addDays } from "./birthday-period";

/**
 * Checks whether a date falls on Saturday or Sunday.
 *
 * @param date - The date as `YYYY-MM-DD`.
 * @returns `true` for a Saturday or a Sunday.
 * @example
 * isWeekend("2026-12-12") // true (Saturday)
 */
export function isWeekend(date: string): boolean {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 || weekday === 6;
}

/**
 * Decides whether a date is a business day: Monday to Friday, and not a holiday
 * of any kind (BR-01).
 *
 * @param date - The date as `YYYY-MM-DD`.
 * @param holidays - Every holiday date, official and company.
 * @returns `true` when the greeting may be sent on that date.
 * @example
 * isBusinessDay("2026-12-25", new Set(["2026-12-25"])) // false (holiday)
 */
export function isBusinessDay(
  date: string,
  holidays: ReadonlySet<string>,
): boolean {
  return !isWeekend(date) && !holidays.has(date);
}

/**
 * Lists the dates that one daily run covers (BR-03). On a business day the run
 * covers `today` and every non-business day after it, up to the next business
 * day. On any other day it covers nothing.
 *
 * `holidays` must include the holidays after `today` too, or the run stops
 * short of a holiday that follows.
 *
 * @param today - The run date as `YYYY-MM-DD`.
 * @param holidays - Every holiday date, official and company.
 * @returns The covered dates in order; empty on a non-business day.
 * @example
 * getCoveredDates("2026-12-11", new Set()) // ["2026-12-11", "2026-12-12", "2026-12-13"]
 */
export function getCoveredDates(
  today: string,
  holidays: ReadonlySet<string>,
): string[] {
  if (!isBusinessDay(today, holidays)) return [];

  const covered = [today];
  let next = addDays(today, 1);
  while (!isBusinessDay(next, holidays)) {
    covered.push(next);
    next = addDays(next, 1);
  }
  return covered;
}
