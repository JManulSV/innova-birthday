/**
 * Server Actions for greeting templates. Each one checks the session with
 * `requireUser()`, validates its input on the server and refreshes the list.
 * Expected failures come back as values, not thrown errors.
 *
 * @see SPEC 06, "Server Actions"
 */
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getInternalCompany } from "@/lib/db/internal-companies";
import {
  removeBackgrounds,
  uploadBackground,
} from "@/lib/db/template-backgrounds";
import {
  activateTemplate as activateTemplateRow,
  deactivateTemplate as deactivateTemplateRow,
  findActiveTemplate,
  getTemplate,
  insertTemplate,
  removeTemplate as removeTemplateRow,
  updateTemplate as updateTemplateRow,
} from "@/lib/db/templates";
import { checkBackground } from "@/lib/domain/template-background";

import { templateSchema } from "./schema";

/** Only the name can be changed in an edit (SPEC 06). */
const templateNameSchema = templateSchema.pick({ name: true });

/** The active template that a new one would replace. */
export type TemplateConflict = { id: string; name: string };

/** Field names of the template form that can carry an error. */
type TemplateField = "name" | "internalCompanyId" | "audience" | "background";

/**
 * What the template form shows after a submit: done, a conflict to confirm
 * (the replace dialog), or the field and general errors.
 */
export type TemplateFormResult =
  | { ok: true; id: string; backgroundChanged: boolean }
  | { ok: false; conflict: TemplateConflict }
  | {
      ok: false;
      error?: string;
      fieldErrors?: Partial<Record<TemplateField, string>>;
    };

/** Message when the chosen internal company is not active (or not found). */
const INACTIVE_COMPANY_MESSAGE = "Elige una empresa interna activa.";

/** Message when no background file was chosen. */
const BACKGROUND_REQUIRED_MESSAGE = "Elige la imagen de fondo.";

/** Message when the background cannot be stored. */
const UPLOAD_ERROR_MESSAGE = "No se pudo subir el fondo. Vuelve a intentarlo.";

/** Message when the save fails after the background was uploaded. */
const SAVE_ERROR_MESSAGE =
  "No se pudo guardar la plantilla. Vuelve a intentarlo.";

/** Message for a replaced template id that does not exist. */
const NOT_FOUND_MESSAGE = "No se encontró la plantilla.";

/**
 * Reads the background file from the form. A missing or empty file counts as none.
 *
 * @param value - The `background` entry of the form data.
 * @returns The file bytes, or `null` when no file was chosen.
 */
async function readBackground(
  value: FormDataEntryValue | null,
): Promise<Uint8Array | null> {
  if (!(value instanceof File) || value.size === 0) return null;
  return new Uint8Array(await value.arrayBuffer());
}

/**
 * Collects the first message of each invalid field from a Zod error.
 *
 * @param issues - The Zod issues of a failed parse.
 * @returns A message for each field that has one.
 */
function fieldErrorsOf(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Partial<Record<TemplateField, string>> {
  const errors: Partial<Record<TemplateField, string>> = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as TemplateField] = issue.message;
    }
  }
  return errors;
}

/**
 * Creates a template from the "Nueva plantilla" form. The new template is
 * active. When an active template exists for the same company and audience,
 * the write goes ahead only if the user confirmed that very template
 * (`replaceId`); otherwise the new conflict is returned. The background is
 * uploaded before the row is written, and removed again if the row is not written.
 *
 * @param formData - The submitted form: name, internalCompanyId, audience,
 *   background, and optionally replaceId.
 * @returns `{ ok: true }`, a conflict to confirm, or the errors to show.
 * @throws The Supabase error when a query fails for a reason other than a conflict.
 * @see SPEC 06, "Conflict rule"
 */
export async function createTemplate(
  formData: FormData,
): Promise<TemplateFormResult> {
  await requireUser();

  const parsed = templateSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    internalCompanyId: String(formData.get("internalCompanyId") ?? ""),
    audience: String(formData.get("audience") ?? ""),
  });
  const fieldErrors = parsed.success ? {} : fieldErrorsOf(parsed.error.issues);

  const bytes = await readBackground(formData.get("background"));
  let backgroundType: "image/png" | "image/jpeg" | undefined;
  if (!bytes) {
    fieldErrors.background = BACKGROUND_REQUIRED_MESSAGE;
  } else {
    const check = checkBackground(bytes);
    if (check.ok) backgroundType = check.type;
    else fieldErrors.background = check.error;
  }

  const replaceRaw = String(formData.get("replaceId") ?? "");
  const replaceId = replaceRaw ? z.uuid().safeParse(replaceRaw) : null;
  if (replaceId && !replaceId.success)
    return { ok: false, error: NOT_FOUND_MESSAGE };

  if (
    !parsed.success ||
    !bytes ||
    !backgroundType ||
    Object.keys(fieldErrors).length > 0
  )
    return { ok: false, fieldErrors };

  const { name, internalCompanyId, audience } = parsed.data;
  const company = await getInternalCompany(internalCompanyId);
  if (!company?.active)
    return {
      ok: false,
      fieldErrors: { internalCompanyId: INACTIVE_COMPANY_MESSAGE },
    };

  // Check for a conflict before uploading, so a refused save leaves no file.
  const replacedId = replaceId?.data;
  const active = await findActiveTemplate(internalCompanyId, audience);
  if (active && active.id !== replacedId)
    return { ok: false, conflict: active };

  let backgroundPath: string;
  try {
    backgroundPath = await uploadBackground(bytes, backgroundType);
  } catch (error) {
    console.error("Could not upload a template background", {
      internalCompanyId,
      error,
    });
    return { ok: false, error: UPLOAD_ERROR_MESSAGE };
  }

  let result;
  try {
    result = await insertTemplate(
      { internalCompanyId, name, audience, backgroundPath },
      replacedId,
    );
  } catch (error) {
    await removeBackgrounds([backgroundPath]);
    throw error;
  }

  if (!result.ok) {
    // Another template became active while the form was open.
    await removeBackgrounds([backgroundPath]);
    const current = await findActiveTemplate(internalCompanyId, audience);
    if (current) return { ok: false, conflict: current };
    return { ok: false, error: SAVE_ERROR_MESSAGE };
  }

  revalidatePath("/templates");
  return { ok: true, id: result.id, backgroundChanged: true };
}

/**
 * Updates a template's name and, when a new file is chosen, its background.
 * Company and audience are never changed, even if the form sends them. With
 * a new background, the file is uploaded first, then the row is written, and
 * the old file is removed last: a failed removal leaves only an unreachable
 * file (SPEC 06, "Files in Storage").
 *
 * @param id - UUID of the template, bound by the form.
 * @param formData - The submitted form: name and, optionally, background.
 * @returns `{ ok: true, id, backgroundChanged }`, or the errors to show
 *   (including "not found"). `backgroundChanged` is true when a new file was stored.
 * @throws The Supabase error when a query fails.
 */
export async function updateTemplate(
  id: string,
  formData: FormData,
): Promise<TemplateFormResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const parsed = templateNameSchema.safeParse({
    name: String(formData.get("name") ?? ""),
  });
  const fieldErrors = parsed.success ? {} : fieldErrorsOf(parsed.error.issues);

  // No file chosen means: keep the current background.
  const bytes = await readBackground(formData.get("background"));
  let backgroundType: "image/png" | "image/jpeg" | undefined;
  if (bytes) {
    const check = checkBackground(bytes);
    if (check.ok) backgroundType = check.type;
    else fieldErrors.background = check.error;
  }

  if (!parsed.success || Object.keys(fieldErrors).length > 0)
    return { ok: false, fieldErrors };

  const current = await getTemplate(validId.data);
  if (!current) return { ok: false, error: NOT_FOUND_MESSAGE };

  const { name } = parsed.data;
  if (!bytes || !backgroundType) {
    const updated = await updateTemplateRow(current.id, { name });
    if (!updated) return { ok: false, error: NOT_FOUND_MESSAGE };
    revalidatePath("/templates");
    return { ok: true, id: current.id, backgroundChanged: false };
  }

  let backgroundPath: string;
  try {
    backgroundPath = await uploadBackground(bytes, backgroundType);
  } catch (error) {
    console.error("Could not upload a template background", {
      templateId: current.id,
      error,
    });
    return { ok: false, error: UPLOAD_ERROR_MESSAGE };
  }

  let updated: boolean;
  try {
    updated = await updateTemplateRow(current.id, {
      name,
      background_path: backgroundPath,
    });
  } catch (error) {
    await removeBackgrounds([backgroundPath]);
    throw error;
  }
  if (!updated) {
    await removeBackgrounds([backgroundPath]);
    return { ok: false, error: NOT_FOUND_MESSAGE };
  }

  await removeBackgrounds([current.background_path]);
  revalidatePath("/templates");
  return { ok: true, id: current.id, backgroundChanged: true };
}

/** Result of deactivate and delete: done, or the message to show. */
export type TemplateActionResult = { ok: true } | { ok: false; error: string };

/** Result of reactivate: done, a conflict to confirm, or the message to show. */
export type ReactivateResult =
  | { ok: true }
  | { ok: false; conflict: TemplateConflict }
  | { ok: false; error: string };

/**
 * Deactivates a template (soft delete). Its company and audience keep no
 * active template until another one is activated (BR-14).
 *
 * @param id - UUID of the template, bound by the row menu.
 * @returns `{ ok: true }`, or the not-found message.
 * @throws The Supabase error when a query fails.
 */
export async function deactivateTemplate(
  id: string,
): Promise<TemplateActionResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };
  const current = await getTemplate(validId.data);
  if (!current) return { ok: false, error: NOT_FOUND_MESSAGE };

  await deactivateTemplateRow(current.id);
  revalidatePath("/templates");
  return { ok: true };
}

/**
 * Activates an inactive template. It is refused while its internal company is
 * inactive. When another template of the same company and audience is active,
 * the result is that conflict; a second call with `replaceId` confirms the
 * replacement of that exact template (SPEC 06, "Conflict rule").
 *
 * @param id - UUID of the template, bound by the row menu.
 * @param replaceId - The active template the user confirmed to replace, if any.
 * @returns `{ ok: true }`, the conflict, or the message to show.
 * @throws The Supabase error when a query fails.
 */
export async function reactivateTemplate(
  id: string,
  replaceId?: string,
): Promise<ReactivateResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  const validReplaceId = replaceId ? z.uuid().safeParse(replaceId) : null;
  if (!validId.success || (validReplaceId && !validReplaceId.success))
    return { ok: false, error: NOT_FOUND_MESSAGE };

  const current = await getTemplate(validId.data);
  if (!current) return { ok: false, error: NOT_FOUND_MESSAGE };
  if (current.active) return { ok: true };

  const company = current.internal_company;
  if (!company.active)
    return {
      ok: false,
      error: `No se puede reactivar: la empresa interna «${company.name}» está inactiva. Reactívala primero.`,
    };

  // Same rule as createTemplate: check before writing, then confirm the exact one.
  const replacedId = validReplaceId?.data;
  const active = await findActiveTemplate(
    current.internal_company_id,
    current.audience,
  );
  if (active && active.id !== replacedId)
    return { ok: false, conflict: active };

  const result = await activateTemplateRow(current.id, replacedId);
  if (result.ok) {
    revalidatePath("/templates");
    return { ok: true };
  }
  if (result.reason === "not-found")
    return { ok: false, error: NOT_FOUND_MESSAGE };

  // Another template became active while the dialog was open.
  const latest = await findActiveTemplate(
    current.internal_company_id,
    current.audience,
  );
  if (latest) return { ok: false, conflict: latest };
  return { ok: false, error: SAVE_ERROR_MESSAGE };
}

/**
 * Deletes a template: the row first, then its background file. A failed file
 * removal only leaves an unreachable file, which is logged (SPEC 06, "Files in Storage").
 *
 * @param id - UUID of the template, bound by the row menu.
 * @returns `{ ok: true }`, or the not-found message.
 * @throws The Supabase error when the delete fails.
 */
export async function deleteTemplate(
  id: string,
): Promise<TemplateActionResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const backgroundPath = await removeTemplateRow(validId.data);
  if (backgroundPath === null) return { ok: false, error: NOT_FOUND_MESSAGE };

  await removeBackgrounds([backgroundPath]);
  revalidatePath("/templates");
  return { ok: true };
}
