/**
 * Validation for the internal company form. Shared by the form (field errors)
 * and the create and update Server Actions (server-side check).
 *
 * @see SPEC 02, "Form schema"
 */
import { z } from "zod";

/** Internal company form input: a trimmed name of 1 to 100 characters. */
export const internalCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Escribe el nombre." })
    .max(100, { error: "El nombre no puede pasar de 100 caracteres." }),
});

/** Parsed internal company form values. */
export type InternalCompanyInput = z.infer<typeof internalCompanySchema>;
