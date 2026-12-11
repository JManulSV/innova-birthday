/**
 * Validation for the client company form. Shared by the form (field errors)
 * and the create and update Server Actions (server-side check).
 *
 * @see SPEC 03, "Form schema"
 */
import { z } from "zod";

/**
 * Client company form input: a trimmed name of 1 to 100 characters, and
 * optional notes of at most 500 characters that are stored as `null` when empty.
 */
export const clientCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Escribe el nombre." })
    .max(100, { error: "El nombre no puede pasar de 100 caracteres." }),
  notes: z
    .string()
    .trim()
    .max(500, { error: "Las notas no pueden pasar de 500 caracteres." })
    .transform((value) => (value === "" ? null : value)),
});

/** Parsed client company form values; `notes` is `null` when empty. */
export type ClientCompanyInput = z.infer<typeof clientCompanySchema>;
