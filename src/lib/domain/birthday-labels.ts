/**
 * Spanish titles and headings of the Cumpleaños screen and the summary
 * emails. Pure functions: the caller passes the dates, as `YYYY-MM-DD` strings.
 *
 * @see SPEC 08, "Domain functions" and "Interface text"
 * @see SPEC 10, "Emails"
 */
import type { BirthdayPeriod, BirthdayView } from "./birthday-period";
import { MONTHS } from "./greeting-text";

/** Spanish weekday names, indexed as `Date.getUTCDay` counts them (0 is Sunday). */
const WEEKDAYS = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

/**
 * Splits a `YYYY-MM-DD` string into its numbers.
 *
 * @param date - The date string.
 * @returns The year, month (1 to 12) and day.
 */
function splitDate(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

/**
 * Returns the Spanish weekday name of a date, in lowercase.
 *
 * @param date - The date as `YYYY-MM-DD`.
 * @returns The weekday, such as "lunes".
 */
function weekdayOf(date: string): string {
  const { year, month, day } = splitDate(date);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

/**
 * Uppercases the first letter of a word.
 *
 * @param value - The word, such as "diciembre".
 * @returns The word with its first letter capitalized.
 */
function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Heading of one day inside the list, without the year.
 *
 * @param date - The day as `YYYY-MM-DD`.
 * @returns The heading, such as "Lunes 28 de diciembre".
 * @example
 * dayHeading("2026-12-28") // "Lunes 28 de diciembre"
 */
export function dayHeading(date: string): string {
  const { day, month } = splitDate(date);
  return `${capitalize(weekdayOf(date))} ${day} de ${MONTHS[month - 1]}`;
}

/**
 * Title of a week period. A week across two months or two years names both
 * months or both years.
 *
 * @param period - The Monday to Sunday period.
 * @returns The title, such as "Del 28 de diciembre de 2026 al 3 de enero de 2027".
 */
function weekTitle(period: BirthdayPeriod): string {
  const from = splitDate(period.from);
  const to = splitDate(period.to);
  const fromMonth = MONTHS[from.month - 1];
  const toMonth = MONTHS[to.month - 1];

  if (from.year !== to.year) {
    return `Del ${from.day} de ${fromMonth} de ${from.year} al ${to.day} de ${toMonth} de ${to.year}`;
  }
  if (from.month !== to.month) {
    return `Del ${from.day} de ${fromMonth} al ${to.day} de ${toMonth} de ${to.year}`;
  }
  return `Del ${from.day} al ${to.day} de ${toMonth} de ${to.year}`;
}

/**
 * Title shown above the list for a period.
 *
 * @param view - "day", "week" or "month".
 * @param period - The period to name.
 * @returns The title, such as "Diciembre de 2026".
 * @example
 * periodTitle("month", { from: "2026-12-01", to: "2026-12-31" }) // "Diciembre de 2026"
 * periodTitle("week", { from: "2026-12-28", to: "2027-01-03" }) // "Del 28 de diciembre de 2026 al 3 de enero de 2027"
 * periodTitle("day", { from: "2026-12-28", to: "2026-12-28" }) // "Lunes 28 de diciembre de 2026"
 */
export function periodTitle(
  view: BirthdayView,
  period: BirthdayPeriod,
): string {
  if (view === "week") return weekTitle(period);

  const { year, month, day } = splitDate(period.from);
  if (view === "day") {
    return `${capitalize(weekdayOf(period.from))} ${day} de ${MONTHS[month - 1]} de ${year}`;
  }
  return `${capitalize(MONTHS[month - 1])} de ${year}`;
}

/**
 * Title of a week inside the monthly summary, without the year.
 *
 * @param period - A week trimmed to its month, as `weeksOfMonth` returns it.
 * @returns The title, or only the date when the week has a single day.
 * @example
 * shortWeekTitle({ from: "2027-01-04", to: "2027-01-10" }) // "Del 4 al 10 de enero"
 * shortWeekTitle({ from: "2027-08-01", to: "2027-08-01" }) // "1 de agosto"
 */
export function shortWeekTitle(period: BirthdayPeriod): string {
  const from = splitDate(period.from);
  const to = splitDate(period.to);
  const month = MONTHS[to.month - 1];
  if (period.from === period.to) return `${to.day} de ${month}`;
  return `Del ${from.day} al ${to.day} de ${month}`;
}
