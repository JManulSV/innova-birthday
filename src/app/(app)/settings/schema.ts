/**
 * Validation for the Ajustes form. Shared by the form (field errors) and the
 * `saveSettings` Server Action (server-side check).
 *
 * @see SPEC 09, "Interface text (Spanish)"
 */
import { z } from "zod";

/** Longest email the settings table accepts (`notify_email`). */
const MAX_EMAIL_LENGTH = 254;

/**
 * Ajustes form input: the recipient email, trimmed, at most 254 characters
 * and a valid email address. The length is checked first, so a long value
 * gets the length message and not the format one.
 */
export const settingsSchema = z.object({
  notifyEmail: z
    .string()
    .trim()
    .max(MAX_EMAIL_LENGTH, {
      error: "El correo no puede pasar de 254 caracteres.",
    })
    .pipe(z.email({ error: "Escribe un correo válido." })),
});

/** Parsed Ajustes form values. */
export type SettingsInput = z.infer<typeof settingsSchema>;
