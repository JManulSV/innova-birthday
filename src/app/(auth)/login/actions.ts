/**
 * Server Action for the login form.
 */
"use server";

import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";

import { loginSchema, type LoginInput } from "./schema";

/**
 * What the login form shows after a failed attempt: the typed email (kept),
 * a message per invalid field, or a general error.
 */
export type LoginState = {
  email: string;
  fieldErrors?: Partial<Record<keyof LoginInput, string>>;
  error?: string;
};

/**
 * Signs the user in with email and password, then redirects to `/`.
 * Invalid input is rejected before calling Supabase.
 *
 * @param _previous - The form's previous state (unused; required by `useActionState`).
 * @param formData - The submitted form, with `email` and `password`.
 * @returns The state to show when sign-in fails; on success it redirects instead.
 * @throws The Supabase error when Supabase Auth cannot be reached.
 */
export async function signIn(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({
    email,
    password: formData.get("password") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors: LoginState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof LoginInput;
      fieldErrors[field] ??= issue.message;
    }
    return { email, fieldErrors };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // An unreachable Auth server is an outage, not wrong credentials.
  if (isAuthRetryableFetchError(error)) throw error;
  if (error) return { email, error: "Correo o contraseña incorrectos." };

  redirect("/");
}
