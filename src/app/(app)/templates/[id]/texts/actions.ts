/**
 * Server Action of the Textos page: saves the text settings of a template.
 * Checks the session, validates the id and every value on the server, and
 * refreshes the list. Expected failures come back as values, not thrown errors.
 *
 * @see SPEC 07, "Server Actions"
 */
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { saveTemplateConfig } from "@/lib/db/templates";
import { fieldKey } from "@/lib/domain/texts-draft";
import { templateConfigSchema } from "@/lib/domain/template-config";

/** Message for an id that is not a UUID or that no template has. */
const NOT_FOUND_MESSAGE = "No se encontró la plantilla.";

/**
 * What the Textos form shows after a save: done, or the errors. Field errors
 * are keyed by `group.field`, such as `name.size`.
 */
export type SaveTextsResult =
  | { ok: true }
  | { ok: false; error?: string; fieldErrors?: Record<string, string> };

/**
 * Saves the text settings of one template.
 *
 * @param id - The template id, from the URL.
 * @param input - The settings from the form; checked again here with the same schema.
 * @returns `{ ok: true }`, the not-found message, or the first error of each field.
 * @throws The Supabase error when the save fails for a reason other than a missing template.
 * @see SPEC 07, "Server Actions"
 */
export async function saveTemplateTexts(
  id: string,
  input: unknown,
): Promise<SaveTextsResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const parsed = templateConfigSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = fieldKey(issue.path);
      if (!(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return { ok: false, fieldErrors };
  }

  const saved = await saveTemplateConfig(validId.data, parsed.data);
  if (!saved) return { ok: false, error: NOT_FOUND_MESSAGE };

  revalidatePath("/templates");
  return { ok: true };
}
