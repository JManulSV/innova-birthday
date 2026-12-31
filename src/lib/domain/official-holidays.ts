/**
 * Official holidays of Mexico (mandatory rest days, Ley Federal del Trabajo,
 * article 74) and the rule that says when a year still needs them. Pure
 * functions; dates are `YYYY-MM-DD` strings.
 *
 * @see SPEC 12, "Official holidays" and "Domain functions"
 * @see docs/business-rules.md#br-02-holidays
 */

/** One official holiday of a year. */
export type OfficialHoliday = { date: string; name: string };

/** First year of the presidential inauguration rule (October 1, every six years). */
const INAUGURATION_FIRST_YEAR = 2024;
const INAUGURATION_PERIOD_YEARS = 6;

/** Formats a year, month and day as `YYYY-MM-DD`. */
function formatDate(year: number, month: number, day: number): string {
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

/**
 * Finds the nth Monday of a month.
 *
 * @param year - The year.
 * @param month - The month, 1 to 12.
 * @param nth - Which Monday: 1 for the first, 3 for the third.
 * @returns The date as `YYYY-MM-DD`.
 */
function nthMondayOfMonth(year: number, month: number, nth: number): string {
  const weekdayOfFirst = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  // Days from the 1st to the first Monday (0 when the 1st is a Monday).
  const offset = (1 - weekdayOfFirst + 7) % 7;
  return formatDate(year, month, 1 + offset + 7 * (nth - 1));
}

/**
 * Lists the official holidays of a year, in date order. The October 1 holiday
 * appears only in the years of the presidential inauguration: 2024, 2030, 2036 and so on.
 *
 * @param year - The year, such as 2027.
 * @returns The official holidays, sorted by date.
 * @example
 * officialHolidays(2027).length // 7
 */
export function officialHolidays(year: number): OfficialHoliday[] {
  const holidays: OfficialHoliday[] = [
    { date: formatDate(year, 1, 1), name: "Año Nuevo" },
    {
      date: nthMondayOfMonth(year, 2, 1),
      name: "Día de la Constitución",
    },
    {
      date: nthMondayOfMonth(year, 3, 3),
      name: "Natalicio de Benito Juárez",
    },
    { date: formatDate(year, 5, 1), name: "Día del Trabajo" },
    { date: formatDate(year, 9, 16), name: "Día de la Independencia" },
    {
      date: nthMondayOfMonth(year, 11, 3),
      name: "Día de la Revolución",
    },
    { date: formatDate(year, 12, 25), name: "Navidad" },
  ];

  if (hasInaugurationHoliday(year)) {
    holidays.push({
      date: formatDate(year, 10, 1),
      name: "Transmisión del Poder Ejecutivo Federal",
    });
  }

  return holidays.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/**
 * Checks whether October 1 of a year is an official holiday: every six years
 * from 2024.
 *
 * @param year - The year.
 * @returns `true` in 2024, 2030, 2036 and so on.
 */
function hasInaugurationHoliday(year: number): boolean {
  return (
    year >= INAUGURATION_FIRST_YEAR &&
    (year - INAUGURATION_FIRST_YEAR) % INAUGURATION_PERIOD_YEARS === 0
  );
}

/**
 * Finds the year whose official holidays are still missing, so the app can
 * show the notice and the load button. It checks the current year first. From
 * December 1 it also checks the next year, so the new year is loaded in time.
 *
 * @param today - The current date as `YYYY-MM-DD` in Mexico City.
 * @param loadedYears - Years that already have at least one official holiday.
 * @returns The year to load, or `null` when nothing is missing.
 * @example
 * missingOfficialYear("2027-12-01", new Set([2027])) // 2028
 */
export function missingOfficialYear(
  today: string,
  loadedYears: ReadonlySet<number>,
): number | null {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));

  if (!loadedYears.has(year)) return year;
  if (month === 12 && !loadedYears.has(year + 1)) return year + 1;
  return null;
}
