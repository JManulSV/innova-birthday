/**
 * Reads the URL parameters of the Cumpleaños screen and builds its links.
 * Pure functions: the current date and year are passed in, never read here.
 *
 * @see SPEC 08, "Birthday parameters"
 */
import { isRealCalendarDate } from "@/lib/domain/birth-date";
import type { BirthdayView } from "@/lib/domain/birthday-period";

/** First and last year accepted in the URL. */
export const FIRST_YEAR = 2000;
export const LAST_YEAR = 2100;

const VIEWS: readonly BirthdayView[] = ["day", "week", "month"];

/** A search parameter as Next.js gives it. */
type SearchValue = string | string[] | undefined;

/** The parameters that keep the screen's state: view, date and company. */
export type BirthdayLinkParams = {
  view: BirthdayView;
  date: string;
  internalCompany?: string;
};

/**
 * Reads the view. A missing, repeated or unknown value is `undefined`; each
 * caller picks its own default.
 *
 * @param raw - The `view` search parameter.
 * @returns "day", "week", "month", or `undefined`.
 */
export function parseView(raw: SearchValue): BirthdayView | undefined {
  const value = typeof raw === "string" ? raw : undefined;
  return VIEWS.find((view) => view === value);
}

/**
 * Reads the date of the period. It must be a real `YYYY-MM-DD` date with a
 * year from 2000 to 2100; anything else means today.
 *
 * @param raw - The `date` search parameter.
 * @param today - Today in Mexico, as `YYYY-MM-DD`.
 * @returns The date from the URL, or `today`.
 */
export function parseDate(raw: SearchValue, today: string): string {
  if (typeof raw !== "string" || !isRealCalendarDate(raw)) return today;
  const year = Number(raw.slice(0, 4));
  return year >= FIRST_YEAR && year <= LAST_YEAR ? raw : today;
}

/**
 * Reads the year of a greeting. It must be four digits from 2000 to 2100;
 * anything else means the current year.
 *
 * @param raw - The `year` search parameter.
 * @param currentYear - The current year in Mexico.
 * @returns The year from the URL, or `currentYear`.
 */
export function parseBirthdayYear(
  raw: SearchValue,
  currentYear: number,
): number {
  if (typeof raw !== "string" || !/^\d{4}$/.test(raw)) return currentYear;
  const year = Number(raw);
  return year >= FIRST_YEAR && year <= LAST_YEAR ? year : currentYear;
}

/**
 * Builds the link to the Cumpleaños screen with its state.
 *
 * @param params - The view, the date and the optional company.
 * @returns The path with its query, such as `/birthdays?view=week&date=2026-12-23`.
 */
export function buildBirthdaysHref(params: BirthdayLinkParams): string {
  const search = new URLSearchParams({ view: params.view, date: params.date });
  if (params.internalCompany) {
    search.set("internalCompany", params.internalCompany);
  }
  return `/birthdays?${search.toString()}`;
}

/**
 * Builds the link to a client's greeting from the Cumpleaños screen. It
 * carries the year of the birthday and the state to return to.
 *
 * @param clientId - The client's id.
 * @param year - The year of the birthday.
 * @param back - The state of the screen to return to.
 * @returns The path with its query.
 */
export function buildGreetingHref(
  clientId: string,
  year: number,
  back: BirthdayLinkParams,
): string {
  const search = new URLSearchParams({
    year: String(year),
    view: back.view,
    date: back.date,
  });
  if (back.internalCompany) {
    search.set("internalCompany", back.internalCompany);
  }
  return `/clients/${clientId}/greeting?${search.toString()}`;
}
