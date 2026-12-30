/**
 * Periods of the Cumpleaños screen: a day, a calendar week (Monday to
 * Sunday) or a calendar month. Dates are `YYYY-MM-DD` strings and all the
 * arithmetic uses UTC, so the server's time zone never matters.
 *
 * @see SPEC 08, "Domain functions"
 * @see SPEC 10, "Domain functions" (weeks of a month)
 */

/** The views of the Cumpleaños screen. Each one shows a period of that length. */
export type BirthdayView = "day" | "week" | "month";

/** First and last day of a period, both included, as `YYYY-MM-DD`. */
export type BirthdayPeriod = { from: string; to: string };

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Reads a `YYYY-MM-DD` string as a UTC date.
 *
 * @param value - The date string.
 * @returns The UTC date at midnight.
 */
function parseUtc(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Writes a UTC date back as `YYYY-MM-DD`.
 *
 * @param date - The UTC date.
 * @returns The date as `YYYY-MM-DD`.
 */
function formatUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Adds a number of days to a `YYYY-MM-DD` string.
 *
 * @param value - The starting date.
 * @param days - Days to add; negative to go back.
 * @returns The new date as `YYYY-MM-DD`.
 * @example
 * addDays("2027-01-01", -1) // "2026-12-31"
 */
export function addDays(value: string, days: number): string {
  return formatUtc(
    new Date(parseUtc(value).getTime() + days * MILLISECONDS_PER_DAY),
  );
}

/**
 * Returns the period that contains a date.
 *
 * @param view - "day", "week" or "month".
 * @param date - Any date inside the period, as `YYYY-MM-DD`.
 * @returns The first and last day of the period.
 * @example
 * getPeriod("week", "2026-12-23") // { from: "2026-12-21", to: "2026-12-27" }
 */
export function getPeriod(view: BirthdayView, date: string): BirthdayPeriod {
  if (view === "day") return { from: date, to: date };

  if (view === "week") {
    // getUTCDay: 0 is Sunday, so (day + 6) % 7 counts the days since Monday.
    const daysSinceMonday = (parseUtc(date).getUTCDay() + 6) % 7;
    const monday = addDays(date, -daysSinceMonday);
    return { from: monday, to: addDays(monday, 6) };
  }

  const [year, month] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    from: `${year}-${pad(month)}-01`,
    to: `${year}-${pad(month)}-${pad(lastDay)}`,
  };
}

/**
 * Moves a date to the previous or next period of the same view.
 *
 * A day moves 1 day and a week moves 7 days. A month moves to day 1 of the
 * previous or next month, so January 31 never skips February.
 *
 * @param view - "day", "week" or "month".
 * @param date - The current date.
 * @param step - -1 for the previous period, 1 for the next one.
 * @returns The new date as `YYYY-MM-DD`.
 * @example
 * shiftDate("month", "2026-01-31", 1) // "2026-02-01"
 */
export function shiftDate(
  view: BirthdayView,
  date: string,
  step: -1 | 1,
): string {
  if (view === "day") return addDays(date, step);
  if (view === "week") return addDays(date, 7 * step);

  const [year, month] = date.split("-").map(Number);
  return formatUtc(new Date(Date.UTC(year, month - 1 + step, 1)));
}

/**
 * Splits a month into its calendar weeks, Monday to Sunday. The first and the
 * last week are trimmed to the month, so every day belongs to exactly one week.
 *
 * @param month - A full calendar month.
 * @returns The weeks in order, between 4 and 6.
 * @example
 * weeksOfMonth({ from: "2027-01-01", to: "2027-01-31" })[0]
 * // { from: "2027-01-01", to: "2027-01-03" }
 * @see BR-09
 */
export function weeksOfMonth(month: BirthdayPeriod): BirthdayPeriod[] {
  const weeks: BirthdayPeriod[] = [];
  let from = month.from;
  while (from <= month.to) {
    const sunday = getPeriod("week", from).to;
    const to = sunday < month.to ? sunday : month.to;
    weeks.push({ from, to });
    from = addDays(to, 1);
  }
  return weeks;
}

/**
 * Lists the calendar months that a period touches.
 *
 * @param period - The period to check.
 * @returns Month numbers from 1 to 12, in order, without repeats. A week
 *   across New Year returns [12, 1].
 * @example
 * monthsInPeriod({ from: "2026-12-28", to: "2027-01-03" }) // [12, 1]
 */
export function monthsInPeriod(period: BirthdayPeriod): number[] {
  const startIndex = monthIndex(period.from);
  const endIndex = monthIndex(period.to);
  const months: number[] = [];
  for (let index = startIndex; index <= endIndex; index++) {
    months.push((index % 12) + 1);
  }
  return months;
}

/**
 * Counts months from year 0, so that December 2026 and January 2027 differ by 1.
 *
 * @param value - A `YYYY-MM-DD` date.
 * @returns The month index.
 */
function monthIndex(value: string): number {
  const [year, month] = value.split("-").map(Number);
  return year * 12 + (month - 1);
}
