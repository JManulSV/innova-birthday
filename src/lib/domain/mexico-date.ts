/**
 * Business dates in Mexico City time. Dates are `YYYY-MM-DD` strings, never
 * server-local dates. The clock is passed in, so the logic stays pure and
 * testable.
 *
 * @see docs/implementation-guidelines.md §3 (business dates)
 */

/** IANA time zone for every business date in the system. */
export const MEXICO_TIME_ZONE = "America/Mexico_City";

const mexicoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: MEXICO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const mexicoDateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: MEXICO_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Returns the calendar date of an instant in Mexico City.
 *
 * @param now - The instant to convert. Defaults to the current time.
 * @returns The date as `YYYY-MM-DD` in America/Mexico_City.
 * @example
 * todayInMexico(new Date("2026-12-12T03:00:00Z")) // "2026-12-11"
 */
export function todayInMexico(now: Date = new Date()): string {
  return mexicoDateFormatter.format(now);
}

/**
 * Returns the year of an instant in Mexico City: the year of a greeting.
 *
 * @param now - The instant to convert. Defaults to the current time.
 * @returns The year, such as 2026.
 * @see SPEC 07, "Birthday text"
 */
export function greetingYear(now: Date = new Date()): number {
  return Number(todayInMexico(now).slice(0, 4));
}

/**
 * Formats an instant as the date and time of the Mexico City clock, for the
 * screens (for example, when a greeting was sent).
 *
 * @param instant - An ISO instant, such as `2026-12-24T15:15:00Z`.
 * @returns The text `DD/MM/YYYY a las HH:MM`, such as `24/12/2026 a las 09:15`.
 * @example
 * formatMexicoDateTime("2026-12-24T15:15:00Z") // "24/12/2026 a las 09:15"
 */
export function formatMexicoDateTime(instant: string): string {
  const parts = mexicoDateTimeFormatter.formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return `${part("day")}/${part("month")}/${part("year")} a las ${part("hour")}:${part("minute")}`;
}
