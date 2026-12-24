/**
 * Server Action for Ajustes: saves the recipient email of the greeting emails
 * (SPEC 09). It checks the session, validates the email with Zod and refreshes
 * the page. Expected failures come back as form state, not thrown errors.
 *
 * @see SPEC 09, "saveSettings"
 */
"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { saveNotifyEmail } from "@/lib/db/settings";

import { settingsSchema } from "./schema";

/**
 * What the form shows after a save: the typed email (kept), a message for the
 * email field, or `ok` when the setting was saved.
 */
export type SettingsFormState = {
  values: { notifyEmail: string };
  fieldErrors?: { notifyEmail?: string };
  ok?: true;
};

/**
 * Saves the recipient email from the Ajustes form.
 *
 * @param _previous - The form's previous state (unused; required by `useActionState`).
 * @param formData - The submitted form, with `notifyEmail`.
 * @returns The state to show: the field error, or `ok`.
 * @throws The Supabase error when the write fails.
 */
export async function saveSettings(
  _previous: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  await requireUser();
  const notifyEmail = String(formData.get("notifyEmail") ?? "");

  const parsed = settingsSchema.safeParse({ notifyEmail });
  if (!parsed.success)
    return {
      values: { notifyEmail },
      fieldErrors: { notifyEmail: parsed.error.issues[0].message },
    };

  await saveNotifyEmail(parsed.data.notifyEmail);
  revalidatePath("/settings");
  return { values: { notifyEmail: parsed.data.notifyEmail }, ok: true };
}
