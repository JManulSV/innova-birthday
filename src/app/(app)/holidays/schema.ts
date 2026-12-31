/**
 * Validation for the Feriados forms. Shared by the forms (field errors) and the
 * Server Actions (server-side check). Dates are `YYYY-MM-DD` strings; the year
 * must be from 2000 to 2100, as the URL accepts (SPEC 12).
 *
 * @see SPEC 12, "Add and edit" and "Interface text"
 */
import { z } from "zod";

import { FIRST_YEAR, LAST_YEAR } from "@/lib/birthday-params";
import { isRealCalendarDate } from "@/lib/domain/birth-date";

/** Most days one range can add, both ends included (SPEC 12). */
export const MAX_RANGE_DAYS = 31;

/** Milliseconds in one day, for counting the days of a range. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * A required date: a real calendar date whose year is from 2000 to 2100.
 */
const dateField = z.string().superRefine((value, ctx) => {
  if (!isRealCalendarDate(value)) {
    ctx.addIssue({ code: "custom", message: "Escribe una fecha válida." });
    return;
  }
  const year = Number(value.slice(0, 4));
  if (year < FIRST_YEAR || year > LAST_YEAR) {
    ctx.addIssue({
      code: "custom",
      message: `El año debe estar entre ${FIRST_YEAR} y ${LAST_YEAR}.`,
    });
  }
});

/** The name of a holiday: 1 to 100 characters, trimmed. */
const nameField = z
  .string()
  .trim()
  .min(1, { error: "Escribe el nombre." })
  .max(100, { error: "El nombre no puede pasar de 100 caracteres." });

/** The type of a holiday: official or company. */
const kindField = z.enum(["official", "company"], {
  error: "Elige el tipo.",
});

/**
 * Values of the edit form: one date, a name and a type. The date can change,
 * so an edit can move a holiday to another day.
 */
export const holidayEditSchema = z.object({
  date: dateField,
  name: nameField,
  kind: kindField,
});

/**
 * Values of the create form: a first date, an optional end date (an empty
 * string means none), a name and a type. An end date before the first date is
 * refused, and so is a range longer than MAX_RANGE_DAYS.
 */
export const holidayCreateSchema = z
  .object({
    date: dateField,
    to: z.string(),
    name: nameField,
    kind: kindField,
  })
  .superRefine((value, ctx) => {
    if (value.to === "" || !isRealCalendarDate(value.date)) return;

    if (!isRealCalendarDate(value.to)) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "Escribe una fecha válida.",
      });
      return;
    }

    const days = Math.round(
      (Date.parse(value.to) - Date.parse(value.date)) / MILLISECONDS_PER_DAY,
    );
    if (days < 0) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "La fecha final debe ser igual o posterior a la fecha.",
      });
    } else if (days + 1 > MAX_RANGE_DAYS) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: `El rango no puede pasar de ${MAX_RANGE_DAYS} días.`,
      });
    }
  });

/** Parsed values of the create form. */
export type HolidayCreateInput = z.infer<typeof holidayCreateSchema>;

/** Parsed values of the edit form. */
export type HolidayEditInput = z.infer<typeof holidayEditSchema>;
