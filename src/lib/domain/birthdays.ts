/**
 * When a client's birthday falls inside a period of the Cumpleaños screen.
 * Pure functions; dates are `YYYY-MM-DD` strings.
 *
 * @see SPEC 08, "Domain functions"
 * @see docs/business-rules.md (BR-04, BR-05)
 */

import type { BirthdayPeriod } from "./birthday-period";

/**
 * Returns the birthday of a person in a given year. A February 29 birthday
 * falls on February 28 in years that are not leap years (BR-05).
 *
 * @param birthDate - The birth date as `YYYY-MM-DD`.
 * @param year - The year of the birthday.
 * @returns The birthday as `YYYY-MM-DD`.
 * @example
 * birthdayInYear("1992-02-29", 2027) // "2027-02-28"
 * birthdayInYear("1992-02-29", 2028) // "2028-02-29"
 */
export function birthdayInYear(birthDate: string, year: number): string {
  const [, month, day] = birthDate.split("-").map(Number);
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const adjustedDay = month === 2 && day === 29 && !isLeapYear ? 28 : day;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(year).padStart(4, "0")}-${pad(month)}-${pad(adjustedDay)}`;
}

/**
 * Returns the day of the period on which a person has their birthday (BR-04).
 * The period can cover two years, so both years are tried. A date on or
 * before the birth date is not a birthday.
 *
 * @param birthDate - The birth date as `YYYY-MM-DD`.
 * @param period - The period to check.
 * @returns The birthday inside the period, or `null` if there is none.
 * @example
 * birthdayInPeriod("1990-01-02", { from: "2026-12-28", to: "2027-01-03" })
 * // "2027-01-02"
 */
export function birthdayInPeriod(
  birthDate: string,
  period: BirthdayPeriod,
): string | null {
  const firstYear = Number(period.from.slice(0, 4));
  const lastYear = Number(period.to.slice(0, 4));

  for (let year = firstYear; year <= lastYear; year++) {
    const candidate = birthdayInYear(birthDate, year);
    const isInPeriod = candidate >= period.from && candidate <= period.to;
    if (isInPeriod && candidate > birthDate) return candidate;
  }
  return null;
}

/**
 * Groups clients by the day of their birthday inside a period. Only days
 * with birthdays are returned, in date order. Clients keep the order they
 * came in.
 *
 * @param clients - Clients with a `birth_date` field.
 * @param period - The period to group.
 * @returns One entry per day that has at least one birthday.
 */
export function groupByBirthday<T extends { birth_date: string }>(
  clients: T[],
  period: BirthdayPeriod,
): { date: string; clients: T[] }[] {
  const groups = new Map<string, T[]>();

  for (const client of clients) {
    const date = birthdayInPeriod(client.birth_date, period);
    if (!date) continue;
    groups.set(date, [...(groups.get(date) ?? []), client]);
  }

  return [...groups.keys()]
    .sort()
    .map((date) => ({ date, clients: groups.get(date) ?? [] }));
}

/**
 * Returns the birthday of a person in a given year, when that year can greet
 * them: the greeting date of a birthday (SPEC 09, BR-05). A date on or before
 * the birth date is not a birthday, so the birth year itself returns `null`.
 *
 * @param birthDate - The birth date as `YYYY-MM-DD`.
 * @param year - The year to greet in.
 * @returns The birthday as `YYYY-MM-DD`, or `null` when the year is not after the birth.
 * @example
 * birthdayToGreet("1992-02-29", 2027) // "2027-02-28"
 * birthdayToGreet("1992-02-29", 1992) // null
 */
export function birthdayToGreet(
  birthDate: string,
  year: number,
): string | null {
  const birthday = birthdayInYear(birthDate, year);
  return birthday > birthDate ? birthday : null;
}
