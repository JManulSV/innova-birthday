/**
 * Server Actions for internal companies: create, rename, deactivate,
 * reactivate and delete permanently with its clients and templates (SPEC 05, SPEC 06).
 * Each one checks
 * the session, validates its input with Zod and refreshes the list. Expected
 * failures come back as values, not thrown errors.
 *
 * @see SPEC 02, "Form state"
 */
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";
import { countActiveClients, countClients } from "@/lib/db/clients";
import {
  getInternalCompany,
  insertInternalCompany,
  removeInternalCompany,
  setInternalCompanyActive,
  updateInternalCompany as updateInternalCompanyRow,
} from "@/lib/db/internal-companies";
import { removeBackgrounds } from "@/lib/db/template-backgrounds";
import { countTemplates } from "@/lib/db/templates";
import { deactivationRefusal } from "@/lib/domain/company-deactivation";
import {
  type CompanyContents,
  isConfirmationMatch,
  needsTypedConfirmation,
} from "@/lib/domain/company-deletion";

import { internalCompanySchema } from "./schema";

/**
 * What the form shows after a save: the typed name (kept), a message for the
 * name field, a general error, or `ok` when the company was saved.
 */
export type InternalCompanyFormState = {
  values: { name: string };
  fieldErrors?: { name?: string };
  error?: string;
  ok?: true;
};

/** Message for an id that does not match any company. */
const NOT_FOUND_MESSAGE = "No se encontró la empresa.";

/**
 * Builds the form state for a duplicate name, depending on whether the company
 * that already uses it is active.
 *
 * @param name - The typed name, kept in the form.
 * @param existingActive - Whether the company with that name is active.
 * @returns The state with the duplicate-name message on the name field.
 */
function duplicateState(
  name: string,
  existingActive: boolean,
): InternalCompanyFormState {
  return {
    values: { name },
    fieldErrors: {
      name: existingActive
        ? "Ya existe una empresa con ese nombre."
        : "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista.",
    },
  };
}

/**
 * Validates the typed name and returns the state with the field message.
 *
 * @param name - The typed name, kept in the form.
 * @returns The parsed values, or the state to show when the name is invalid.
 */
function validateName(
  name: string,
):
  | { ok: true; data: { name: string } }
  | { ok: false; state: InternalCompanyFormState } {
  const parsed = internalCompanySchema.safeParse({ name });
  if (parsed.success) return { ok: true, data: parsed.data };

  return {
    ok: false,
    state: {
      values: { name },
      fieldErrors: { name: parsed.error.issues[0].message },
    },
  };
}

/**
 * Creates an internal company from the "Nueva empresa interna" form.
 *
 * @param _previous - The form's previous state (unused; required by `useActionState`).
 * @param formData - The submitted form, with `name`.
 * @returns The state to show: field errors, a duplicate name, or `ok`.
 */
export async function createInternalCompany(
  _previous: InternalCompanyFormState,
  formData: FormData,
): Promise<InternalCompanyFormState> {
  await requireUser();
  const name = String(formData.get("name") ?? "");

  const valid = validateName(name);
  if (!valid.ok) return valid.state;

  const result = await insertInternalCompany(valid.data);
  if (!result.ok) return duplicateState(name, result.existingActive);

  revalidatePath("/internal-companies");
  return { values: { name }, ok: true };
}

/**
 * Renames an internal company from the "Editar empresa interna" form.
 *
 * @param id - UUID of the company, bound by the form.
 * @param _previous - The form's previous state (unused; required by `useActionState`).
 * @param formData - The submitted form, with `name`.
 * @returns The state to show: field errors, a duplicate name, a general error, or `ok`.
 */
export async function updateInternalCompany(
  id: string,
  _previous: InternalCompanyFormState,
  formData: FormData,
): Promise<InternalCompanyFormState> {
  await requireUser();
  const name = String(formData.get("name") ?? "");

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { values: { name }, error: NOT_FOUND_MESSAGE };

  const valid = validateName(name);
  if (!valid.ok) return valid.state;

  const result = await updateInternalCompanyRow(validId.data, valid.data);
  if (!result.ok && result.reason === "duplicate")
    return duplicateState(name, result.existingActive);
  if (!result.ok) return { values: { name }, error: NOT_FOUND_MESSAGE };

  revalidatePath("/internal-companies");
  return { values: { name }, ok: true };
}

/**
 * Deactivates an internal company (soft delete, BR-13). The confirmation dialog
 * is shown by the caller.
 *
 * @param id - UUID of the company.
 * @returns `ok`, or a user-facing error in Spanish.
 */
export async function deactivateInternalCompany(
  id: string,
): Promise<ActionResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const activeClients = await countActiveClients({
    internalCompanyId: validId.data,
  });
  if (activeClients > 0)
    return { ok: false, error: deactivationRefusal(activeClients) };

  return setActive(validId.data, false);
}

/**
 * Reactivates an inactive internal company. No confirmation is needed.
 *
 * @param id - UUID of the company.
 * @returns `ok`, or a user-facing error in Spanish.
 */
export async function reactivateInternalCompany(
  id: string,
): Promise<ActionResult> {
  await requireUser();
  return setActive(id, true);
}

/**
 * Shared body of deactivate and reactivate: updates the flag and refreshes
 * the list. The caller has already checked the session.
 *
 * @param id - UUID of the company.
 * @param active - The new active flag.
 * @returns `ok`, or the not-found message when the id is not valid.
 */
async function setActive(id: string, active: boolean): Promise<ActionResult> {
  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  await setInternalCompanyActive(validId.data, active);
  revalidatePath("/internal-companies");
  return { ok: true, data: undefined };
}

/** Message for a typed name that does not match the company name (SPEC 05). */
const CONFIRMATION_MISMATCH_MESSAGE =
  "Escribe el nombre exacto de la empresa para confirmar.";

/**
 * Counts what deleting an internal company removes: its clients and its
 * templates, active and inactive.
 *
 * @param id - UUID of the company (already validated).
 * @returns The number of clients and templates.
 * @throws The Supabase error when a count query fails.
 */
async function countInternalContents(id: string): Promise<CompanyContents> {
  const [clients, templates] = await Promise.all([
    countClients({ internalCompanyId: id }),
    countTemplates(id),
  ]);
  return { clients, templates };
}

/**
 * Counts the clients and templates of an internal company for the delete
 * dialog (SPEC 05, SPEC 06).
 *
 * @param id - UUID of the company.
 * @returns The counts, or a user-facing error when the id is not valid.
 * @throws The Supabase error when a count query fails.
 */
export async function countInternalCompanyContents(
  id: string,
): Promise<ActionResult<CompanyContents>> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  return { ok: true, data: await countInternalContents(validId.data) };
}

/**
 * Permanently deletes an internal company with its clients and templates (SPEC 05,
 * SPEC 06, BR-13). When the company has clients or templates at confirm time, the
 * typed name must match exactly, even if the dialog showed none. The template
 * files are removed after their rows.
 *
 * @param id - UUID of the company.
 * @param confirmName - The name the user typed in the confirmation field.
 * @returns The clients and templates deleted with the company, or a user-facing error.
 * @throws The Supabase error when a query fails.
 * @see BR-13
 */
export async function deleteInternalCompany(
  id: string,
  confirmName: string,
): Promise<ActionResult<CompanyContents>> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const company = await getInternalCompany(validId.data);
  if (!company) return { ok: false, error: NOT_FOUND_MESSAGE };

  const contents = await countInternalContents(company.id);
  if (
    needsTypedConfirmation(contents) &&
    !isConfirmationMatch(confirmName, company.name)
  )
    return { ok: false, error: CONFIRMATION_MISMATCH_MESSAGE };

  const removed = await removeInternalCompany(company.id);
  if (!removed) return { ok: false, error: NOT_FOUND_MESSAGE };

  await removeBackgrounds(removed.backgroundPaths);
  revalidatePath("/internal-companies");
  revalidatePath("/clients");
  revalidatePath("/templates");
  return {
    ok: true,
    data: {
      clients: removed.deletedClients,
      templates: removed.backgroundPaths.length,
    },
  };
}
