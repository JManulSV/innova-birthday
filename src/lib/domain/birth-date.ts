/**
 * Rules for a client's birth date: a real calendar date, not before 1900 and
 * not after today. Pure functions; dates are `YYYY-MM-DD` strings.
 *
 * @see SPEC 04, "Domain functions"
 */

/** Earliest birth date the system accepts (SPEC 04, enforced in the database too). */
export const EARLIEST_BIRTH_DATE = "1900-01-01";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Checks that a `YYYY-MM-DD` string is a real calendar date, such as
 * 1992-02-29 but not 1993-02-29.
 *
 * @param value - The date to check.
 * @returns `true` when the string is a real date.
 */
export function isRealCalendarDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  // Date rolls over invalid days (Feb 30 becomes Mar 1), so compare the parts back.
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Decides whether a birth date can be saved: a real calendar date, from
 * 1900-01-01 up to and including `today`.
 *
 * @param value - The birth date as typed (`YYYY-MM-DD`).
 * @param today - The current business date (`YYYY-MM-DD`, Mexico time).
 * @returns `true` when the birth date is valid.
 * @example
 * isValidBirthDate("1992-02-29", "2026-12-11") // true
 * isValidBirthDate("1993-02-29", "2026-12-11") // false
 */
export function isValidBirthDate(value: string, today: string): boolean {
  if (!isRealCalendarDate(value)) return false;
  return value >= EARLIEST_BIRTH_DATE && value <= today;
}

/**
 * Formats a stored birth date for people to read.
 *
 * @param value - The birth date as stored (`YYYY-MM-DD`).
 * @returns The date as `DD/MM/YYYY`.
 * @example
 * formatBirthDate("1990-01-02") // "02/01/1990"
 */
export function formatBirthDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}
