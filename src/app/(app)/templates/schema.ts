/**
 * Validation for the template form. Shared by the form (field errors) and the
 * create Server Action (server-side check). The background file is checked
 * separately, from its bytes (`checkBackground`).
 *
 * @see SPEC 06, "Interface text"
 */
import { z } from "zod";

import { AUDIENCES } from "@/lib/domain/template-audience";

/** Template form values: a trimmed name, an internal company and an audience. */
export const templateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Escribe el nombre." })
    .max(100, { error: "El nombre no puede pasar de 100 caracteres." }),
  internalCompanyId: z.uuid({ error: "Elige la empresa interna." }),
  audience: z.enum(AUDIENCES, { error: "Elige la audiencia." }),
});

/** Parsed template form values. */
export type TemplateInput = z.infer<typeof templateSchema>;
