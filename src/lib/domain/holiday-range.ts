/**
 * Plans the holiday dates that a "Agregar" form will save, for one date or a
 * range of dates (SPEC 12, "Add and edit"). Pure function; dates are
 * `YYYY-MM-DD` strings.
 *
 * @see SPEC 12, "Domain functions"
 */
import { addDays } from "./birthday-period";
import { isWeekend } from "./business-days";

/** What the form asked for: a start date, an optional end date, and the dates already taken. */
export type HolidayRangeInput = {
  from: string;
  to: string | null;
  existing: ReadonlySet<string>;
};

/** The dates to save, and how many days of the range were left out. */
export type HolidayRangePlan = { dates: string[]; skipped: number };

/**
 * Plans the dates to save.
 *
 * Without an end date, or when the end equals the start, the plan is one day:
 * a weekend is accepted, and only a date that is already a holiday is skipped.
 *
 * With an end date, every day from start to end (both included) is considered.
 * Weekends and dates that are already holidays are skipped, and `skipped`
 * counts them.
 *
 * @param input - The start, the optional end and the dates already taken.
 * @returns The dates to save, in order, and the number of days skipped.
 * @example
 * planHolidayDates({ from: "2027-12-11", to: null, existing: new Set() })
 * // { dates: ["2027-12-11"], skipped: 0 }
 */
export function planHolidayDates({
  from,
  to,
  existing,
}: HolidayRangeInput): HolidayRangePlan {
  if (to === null || to === from) {
    return existing.has(from)
      ? { dates: [], skipped: 1 }
      : { dates: [from], skipped: 0 };
  }

  const dates: string[] = [];
  let total = 0;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    total += 1;
    if (!isWeekend(day) && !existing.has(day)) dates.push(day);
  }
  return { dates, skipped: total - dates.length };
}
