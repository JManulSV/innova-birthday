/**
 * Breaks the birthdays of a month down by week and internal company, for the
 * monthly summary email. Pure functions; dates are `YYYY-MM-DD` strings.
 *
 * @see BR-09
 * @see SPEC 10, "Domain functions"
 */
import { weeksOfMonth, type BirthdayPeriod } from "./birthday-period";

/** One week of the month, with its birthdays grouped by internal company. */
export type MonthWeek = {
  /** The week, trimmed to the month. */
  period: BirthdayPeriod;
  total: number;
  /** Only the companies with birthdays that week, by name. */
  companies: { name: string; clients: { fullName: string; date: string }[] }[];
};

/** The birthdays of a month. The totals of the weeks add up to `total`. */
export type MonthBreakdown = { total: number; weeks: MonthWeek[] };

/** One birthday, with the day it falls on. */
type Birthday = { fullName: string; internalCompany: string; date: string };

/**
 * Breaks the birthdays of a month down by week, and each week by company.
 *
 * @param days - The days with birthdays of the month, in any order.
 * @param month - The full calendar month.
 * @returns The total and every week, also the ones with no birthdays. Inside a
 *   company, the clients go by date and then by name.
 * @see BR-09
 */
export function breakdownByWeek(
  days: {
    date: string;
    clients: { fullName: string; internalCompany: string }[];
  }[],
  month: BirthdayPeriod,
): MonthBreakdown {
  const birthdays: Birthday[] = days.flatMap((day) =>
    day.clients.map(({ fullName, internalCompany }) => ({
      fullName,
      internalCompany,
      date: day.date,
    })),
  );

  const weeks = weeksOfMonth(month).map((period) => {
    const inWeek = birthdays.filter(
      ({ date }) => date >= period.from && date <= period.to,
    );
    return {
      period,
      total: inWeek.length,
      companies: groupByCompany(inWeek),
    };
  });

  return { total: weeks.reduce((sum, week) => sum + week.total, 0), weeks };
}

/**
 * Groups the birthdays of a week by internal company, all of them sorted.
 *
 * @param birthdays - The birthdays of one week.
 * @returns The companies by name, with their clients by date and then by name.
 */
function groupByCompany(birthdays: Birthday[]): MonthWeek["companies"] {
  const names = [
    ...new Set(birthdays.map(({ internalCompany }) => internalCompany)),
  ].sort(compareNames);

  return names.map((name) => ({
    name,
    clients: birthdays
      .filter(({ internalCompany }) => internalCompany === name)
      .map(({ fullName, date }) => ({ fullName, date }))
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || compareNames(a.fullName, b.fullName),
      ),
  }));
}

/**
 * Compares two names in Spanish order, so "Álvaro" goes before "Beatriz".
 *
 * @param a - The first name.
 * @param b - The second name.
 * @returns A negative number when `a` goes first, as `Array.sort` expects.
 */
function compareNames(a: string, b: string): number {
  return a.localeCompare(b, "es");
}
