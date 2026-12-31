/**
 * Server Actions for the Feriados forms: adding one holiday or a range, and
 * editing one. Each checks the session with `requireUser()`, validates its input
 * on the server and refreshes the lists. Expected failures come back as values.
 *
 * @see SPEC 12, "Server Actions"
 */
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { FIRST_YEAR, LAST_YEAR } from "@/lib/birthday-params";
import { requireUser } from "@/lib/auth";
import {
  getHoliday,
  insertHolidays,
  listHolidays,
  listOfficialYears,
  removeHoliday,
  updateHoliday as updateHolidayRow,
} from "@/lib/db/holidays";
import { isRealCalendarDate } from "@/lib/domain/birth-date";
import { todayInMexico } from "@/lib/domain/mexico-date";
import { officialHolidays } from "@/lib/domain/official-holidays";
import { planHolidayDates } from "@/lib/domain/holiday-range";

import {
  holidayCreateSchema,
  holidayEditSchema,
  type HolidayCreateInput,
} from "./schema";

/** Field names of the Feriados forms that can carry an error. */
export type HolidayField = "date" | "to" | "name" | "kind";

/**
 * What the Feriados forms show after a submit: done, with the year to go to and
 * the message to show, or the errors.
 */
export type HolidayFormResult =
  | { ok: true; year: number; message: string }
  | {
      ok: false;
      error?: string;
      fieldErrors?: Partial<Record<HolidayField, string>>;
    };

/** Message when the date already has a holiday. */
const DUPLICATE_MESSAGE = "Ya hay un feriado en esa fecha.";

/** Message when every day of a range is skipped. */
const ALL_SKIPPED_MESSAGE =
  "Todos los días del rango ya son feriado o fin de semana.";

/** Message for a holiday that does not exist. */
const NOT_FOUND_MESSAGE = "No se encontró el feriado.";

/** Message when the year of the official holidays is outside 2000 to 2100. */
const YEAR_RANGE_MESSAGE = `El año debe estar entre ${FIRST_YEAR} y ${LAST_YEAR}.`;

/** Message when the official holidays of a past year are asked for. */
const PAST_YEAR_MESSAGE =
  "Solo se cargan los feriados oficiales del año actual o de un año posterior.";

/** What the delete and load actions show: a message, or the error. */
export type HolidayActionResult =
  { ok: true; message: string } | { ok: false; error: string };

/**
 * Message for an official holiday in a year whose official holidays are not loaded.
 *
 * @param year - The year that still needs its official holidays.
 */
function officialYearMessage(year: number): string {
  return `Primero carga los feriados oficiales de ${year}.`;
}

/**
 * Collects the first message of each invalid field from a Zod error.
 *
 * @param issues - The Zod issues of a failed parse.
 * @returns A message for each field that has one.
 */
function fieldErrorsOf(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Partial<Record<HolidayField, string>> {
  const errors: Partial<Record<HolidayField, string>> = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as HolidayField] = issue.message;
    }
  }
  return errors;
}

/**
 * Reads a text entry of the form. A missing entry is an empty string.
 *
 * @param formData - The submitted form.
 * @param key - The field name.
 */
function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "");
}

/**
 * Lists every year from the first to the last one, both included.
 *
 * @param from - First date, as `YYYY-MM-DD`.
 * @param to - Last date, as `YYYY-MM-DD`.
 */
function yearsBetween(from: string, to: string): number[] {
  const years: number[] = [];
  for (
    let year = Number(from.slice(0, 4));
    year <= Number(to.slice(0, 4));
    year++
  ) {
    years.push(year);
  }
  return years;
}

/** Refreshes the screens that show holidays. */
function refreshHolidays(): void {
  revalidatePath("/holidays");
  revalidatePath("/birthdays");
}

/**
 * Adds one holiday, or a range of them, from the "Agregar" form. An end date
 * creates one holiday per day, skipping weekends and dates that already have
 * one. A single date that already has a holiday is refused. An official
 * holiday is refused in a year whose official holidays are not loaded yet.
 *
 * @param formData - The submitted form: date, to, name and kind.
 * @returns The year of the first date with its message, or the errors.
 * @throws The Supabase error when a query fails.
 * @see SPEC 12, "Add and edit"
 */
export async function createHolidays(
  formData: FormData,
): Promise<HolidayFormResult> {
  await requireUser();

  const parsed = holidayCreateSchema.safeParse({
    date: text(formData, "date"),
    to: text(formData, "to"),
    name: text(formData, "name"),
    kind: text(formData, "kind"),
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) };
  }

  const input: HolidayCreateInput = parsed.data;
  const { date, name, kind } = input;
  const to = input.to === "" || input.to === date ? null : input.to;
  const lastDate = to ?? date;

  if (kind === "official") {
    const years = yearsBetween(date, lastDate);
    const loaded = await listOfficialYears(years);
    const missing = years.find((year) => !loaded.has(year));
    if (missing !== undefined) {
      return {
        ok: false,
        fieldErrors: { kind: officialYearMessage(missing) },
      };
    }
  }

  const existing = new Set(
    (await listHolidays({ from: date, to: lastDate })).map((row) => row.date),
  );
  const plan = planHolidayDates({ from: date, to, existing });

  if (plan.dates.length === 0) {
    return to === null
      ? { ok: false, fieldErrors: { date: DUPLICATE_MESSAGE } }
      : { ok: false, error: ALL_SKIPPED_MESSAGE };
  }

  const inserted = await insertHolidays(
    plan.dates.map((day) => ({ date: day, name, kind })),
  );
  if (to === null && inserted === 0) {
    return { ok: false, fieldErrors: { date: DUPLICATE_MESSAGE } };
  }

  refreshHolidays();
  const message =
    to === null
      ? "Feriado guardado."
      : `Feriados agregados: ${inserted}. Días omitidos: ${plan.skipped}.`;
  return { ok: true, year: Number(date.slice(0, 4)), message };
}

/**
 * Changes the date, name and type of one holiday, from the edit form. The date
 * can move, but not onto a date that already has a holiday. An official holiday
 * is refused in a year whose official holidays are not loaded yet.
 *
 * @param date - The current date of the holiday, as `YYYY-MM-DD`.
 * @param formData - The submitted form: date, name and kind.
 * @returns The year of the new date with its message, or the errors.
 * @throws The Supabase error when a query fails.
 * @see SPEC 12, "Add and edit"
 */
export async function updateHoliday(
  date: string,
  formData: FormData,
): Promise<HolidayFormResult> {
  await requireUser();

  if (!isRealCalendarDate(date)) {
    return { ok: false, error: NOT_FOUND_MESSAGE };
  }
  const current = await getHoliday(date);
  if (!current) return { ok: false, error: NOT_FOUND_MESSAGE };

  const parsed = holidayEditSchema.safeParse({
    date: text(formData, "date"),
    name: text(formData, "name"),
    kind: text(formData, "kind"),
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsOf(parsed.error.issues) };
  }

  const { date: newDate, name, kind } = parsed.data;
  const year = Number(newDate.slice(0, 4));
  if (kind === "official") {
    const loaded = await listOfficialYears([year]);
    if (!loaded.has(year)) {
      return {
        ok: false,
        fieldErrors: { kind: officialYearMessage(year) },
      };
    }
  }

  const result = await updateHolidayRow(date, { date: newDate, name, kind });
  if (!result.ok) {
    return result.reason === "duplicate"
      ? { ok: false, fieldErrors: { date: DUPLICATE_MESSAGE } }
      : { ok: false, error: NOT_FOUND_MESSAGE };
  }

  refreshHolidays();
  return { ok: true, year, message: "Feriado guardado." };
}

/**
 * Deletes one holiday after its confirmation dialog. Nothing else changes: if
 * it was the last official holiday of its year, the load button comes back.
 *
 * @param date - The date of the holiday, as `YYYY-MM-DD`.
 * @returns The message to show, or the error.
 * @throws The Supabase error when a query fails.
 * @see SPEC 12, "Screen"
 */
export async function deleteHoliday(
  date: string,
): Promise<HolidayActionResult> {
  await requireUser();

  if (!isRealCalendarDate(date)) {
    return { ok: false, error: NOT_FOUND_MESSAGE };
  }
  const removed = await removeHoliday(date);
  if (!removed) return { ok: false, error: NOT_FOUND_MESSAGE };

  refreshHolidays();
  return { ok: true, message: "Feriado eliminado." };
}

/**
 * Adds the official holidays of one year, from the "Cargar feriados oficiales"
 * button. It works only for the current year or a later one, and only when the
 * year has no official holidays yet. A company holiday already on an official
 * date keeps its row.
 *
 * @param year - The year to load, such as 2028.
 * @returns The number of holidays added, or the error.
 * @throws The Supabase error when a query fails.
 * @see SPEC 12, "Load the official holidays"
 */
export async function loadOfficialHolidays(
  year: number,
): Promise<HolidayActionResult> {
  await requireUser();

  const parsed = z
    .number()
    .int()
    .min(FIRST_YEAR)
    .max(LAST_YEAR)
    .safeParse(year);
  if (!parsed.success) return { ok: false, error: YEAR_RANGE_MESSAGE };

  const currentYear = Number(todayInMexico().slice(0, 4));
  if (parsed.data < currentYear) {
    return { ok: false, error: PAST_YEAR_MESSAGE };
  }

  const loaded = await listOfficialYears([parsed.data]);
  if (loaded.has(parsed.data)) {
    return {
      ok: false,
      error: `Los feriados oficiales de ${parsed.data} ya están cargados.`,
    };
  }

  const inserted = await insertHolidays(
    officialHolidays(parsed.data).map((holiday) => ({
      ...holiday,
      kind: "official" as const,
    })),
  );

  refreshHolidays();
  return {
    ok: true,
    message: `Feriados oficiales agregados: ${inserted}.`,
  };
}
