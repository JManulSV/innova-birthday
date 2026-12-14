/**
 * Validation for the client form. Shared by the form (field errors) and the
 * create and update Server Actions (server-side check). Empty optional values
 * become `null`, never `''`.
 *
 * @see SPEC 04, "Form schema"
 */
import { z } from "zod";

import {
  EARLIEST_BIRTH_DATE,
  isRealCalendarDate,
  isValidBirthDate,
} from "@/lib/domain/birth-date";
import { todayInMexico } from "@/lib/domain/mexico-date";

/** Sex of a client, as stored in the `gender` enum. */
export type Gender = "female" | "male" | "unspecified";

/**
 * Placeholder for a client company that is no longer active: the form shows
 * it instead of preselecting "Ninguna", so saving cannot unlink it silently.
 * It is not a UUID, so the schema rejects it until the user picks a company.
 */
export const PENDING_CLIENT_COMPANY = "pending";

/**
 * Returns the message for a birth date that cannot be saved, or `undefined`
 * when it is valid. The messages say which rule failed.
 *
 * @param value - The birth date as typed (`YYYY-MM-DD`).
 * @param today - The current business date (`YYYY-MM-DD`, Mexico time).
 * @returns The Spanish message for the first failed rule, or `undefined`.
 */
function birthDateProblem(value: string, today: string): string | undefined {
  if (value === "") return "Escribe la fecha de nacimiento.";
  if (isValidBirthDate(value, today)) return undefined;
  if (!isRealCalendarDate(value)) return "La fecha de nacimiento no es válida.";
  if (value < EARLIEST_BIRTH_DATE)
    return "La fecha de nacimiento debe ser de 1900 o después.";
  return "La fecha de nacimiento no puede ser posterior a hoy.";
}

/**
 * Client form input: trimmed text fields, a real birth date that is not in
 * the future, and company ids. Blank optional fields become `null`.
 */
export const clientSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, { error: "Escribe el nombre completo." })
    .max(100, { error: "El nombre no puede pasar de 100 caracteres." }),
  birthDate: z.string().superRefine((value, ctx) => {
    const problem = birthDateProblem(value, todayInMexico());
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  }),
  gender: z.enum(["female", "male", "unspecified"], {
    error: "Elige el sexo.",
  }),
  internalCompanyId: z.uuid({ error: "Elige la empresa interna." }),
  clientCompanyId: z
    .string()
    .transform((value) => (value === "" ? null : value))
    .pipe(z.uuid({ error: "Elige una empresa cliente." }).nullable()),
  email: z
    .string()
    .trim()
    .max(254, { error: "El correo electrónico no es válido." })
    .transform((value) => (value === "" ? null : value))
    .pipe(z.email({ error: "El correo electrónico no es válido." }).nullable()),
  phone: z
    .string()
    .trim()
    .max(20, { error: "El teléfono no puede pasar de 20 caracteres." })
    .regex(/^[0-9 +()-]*$/, {
      error:
        "El teléfono solo puede tener números, espacios, +, - y paréntesis.",
    })
    .transform((value) => (value === "" ? null : value)),
  notes: z
    .string()
    .trim()
    .max(500, { error: "Las notas no pueden pasar de 500 caracteres." })
    .transform((value) => (value === "" ? null : value)),
});

/** Parsed client form values, with blank optional fields as `null`. */
export type ClientInput = z.infer<typeof clientSchema>;
