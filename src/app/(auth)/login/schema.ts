/**
 * Validation for the login form. Shared by the form (field errors) and the
 * `signIn` Server Action (server-side check).
 */
import { z } from "zod";

/** Login form input: a trimmed email and a non-empty password. */
export const loginSchema = z.object({
  email: z.string().trim().email({ error: "Escribe un correo válido." }),
  password: z.string().min(1, { error: "Escribe tu contraseña." }),
});

/** Parsed login form values. */
export type LoginInput = z.infer<typeof loginSchema>;
