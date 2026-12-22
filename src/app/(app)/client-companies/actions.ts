/**
 * Server Actions for client companies: create, edit, deactivate, reactivate
 * and delete permanently with its clients (SPEC 05). Each one checks the
 * session, validates its input with Zod and refreshes the list. Expected
 * failures come back as values, not thrown errors.
 *
 * @see SPEC 03, "Form state"
 */
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";
import {
  getClientCompany,
  insertClientCompany,
  removeClientCompany,
  setClientCompanyActive,
  updateClientCompany as updateClientCompanyRow,
} from "@/lib/db/client-companies";
import { countActiveClients, countClients } from "@/lib/db/clients";
import { deactivationRefusal } from "@/lib/domain/company-deactivation";
import {
  type CompanyContents,
  isConfirmationMatch,
  needsTypedConfirmation,
} from "@/lib/domain/company-deletion";

import { type ClientCompanyInput, clientCompanySchema } from "./schema";

/**
 * What the form shows after a save: the typed values (kept), messages for
 * the fields, a general error, or `ok` when the company was saved.
 */
export type ClientCompanyFormState = {
  values: { name: string; notes: string };
  fieldErrors?: { name?: string; notes?: string };
  error?: string;
  ok?: true;
};

/** Message for an id that does not match any company. */
const NOT_FOUND_MESSAGE = "No se encontró la empresa.";

/**
 * Builds the form state for a duplicate name, depending on whether the company
 * that already uses it is active.
 *
 * @param values - The typed values, kept in the form.
 * @param existingActive - Whether the company with that name is active.
 * @returns The state with the duplicate-name message on the name field.
 */
function duplicateState(
  values: ClientCompanyFormState["values"],
  existingActive: boolean,
): ClientCompanyFormState {
  return {
    values,
    fieldErrors: {
      name: existingActive
        ? "Ya existe una empresa con ese nombre."
        : "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista.",
    },
  };
}

/**
 * Reads the submitted fields as strings. A missing field counts as empty.
 *
 * @param formData - The submitted form.
 * @returns The raw `name` and `notes` values.
 */
function readValues(formData: FormData): ClientCompanyFormState["values"] {
  return {
    name: String(formData.get("name") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  };
}

/**
 * Validates the typed values and returns the state with the field messages.
 *
 * @param values - The typed values, kept in the form.
 * @returns The parsed input, or the state to show when a field is invalid.
 */
function validateValues(
  values: ClientCompanyFormState["values"],
):
  | { ok: true; data: ClientCompanyInput }
  | { ok: false; state: ClientCompanyFormState } {
  const parsed = clientCompanySchema.safeParse(values);
  if (parsed.success) return { ok: true, data: parsed.data };

  const issue = parsed.error.issues[0];
  const field = issue.path[0] === "notes" ? "notes" : "name";
  return {
    ok: false,
    state: { values, fieldErrors: { [field]: issue.message } },
  };
}

/**
 * Creates a client company from the "Nueva empresa cliente" form.
 *
 * @param _previous - The form's previous state (unused; required by `useActionState`).
 * @param formData - The submitted form, with `name` and `notes`.
 * @returns The state to show: field errors, a duplicate name, or `ok`.
 */
export async function createClientCompany(
  _previous: ClientCompanyFormState,
  formData: FormData,
): Promise<ClientCompanyFormState> {
  await requireUser();
  const values = readValues(formData);

  const valid = validateValues(values);
  if (!valid.ok) return valid.state;

  const result = await insertClientCompany(valid.data);
  if (!result.ok) return duplicateState(values, result.existingActive);

  revalidatePath("/client-companies");
  return { values, ok: true };
}

/**
 * Updates a client company from the "Editar empresa cliente" form.
 *
 * @param id - UUID of the company, bound by the form.
 * @param _previous - The form's previous state (unused; required by `useActionState`).
 * @param formData - The submitted form, with `name` and `notes`.
 * @returns The state to show: field errors, a duplicate name, a general error, or `ok`.
 */
export async function updateClientCompany(
  id: string,
  _previous: ClientCompanyFormState,
  formData: FormData,
): Promise<ClientCompanyFormState> {
  await requireUser();
  const values = readValues(formData);

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { values, error: NOT_FOUND_MESSAGE };

  const valid = validateValues(values);
  if (!valid.ok) return valid.state;

  const result = await updateClientCompanyRow(validId.data, valid.data);
  if (!result.ok && result.reason === "duplicate")
    return duplicateState(values, result.existingActive);
  if (!result.ok) return { values, error: NOT_FOUND_MESSAGE };

  revalidatePath("/client-companies");
  return { values, ok: true };
}

/**
 * Deactivates a client company (soft delete, BR-13). A company with active
 * clients is refused (BR-12). The confirmation dialog is shown by the caller.
 *
 * @param id - UUID of the company.
 * @returns `ok`, or a user-facing error in Spanish (BR-12 refusal included).
 * @throws The Supabase error when a query fails.
 * @see BR-12
 */
export async function deactivateClientCompany(
  id: string,
): Promise<ActionResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const activeClients = await countActiveClients({
    clientCompanyId: validId.data,
  });
  if (activeClients > 0)
    return { ok: false, error: deactivationRefusal(activeClients) };

  return setActive(validId.data, false);
}

/**
 * Reactivates an inactive client company. No confirmation is needed.
 *
 * @param id - UUID of the company.
 * @returns `ok`, or a user-facing error in Spanish.
 */
export async function reactivateClientCompany(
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

  await setClientCompanyActive(validId.data, active);
  revalidatePath("/client-companies");
  return { ok: true, data: undefined };
}

/** Message for a typed name that does not match the company name (SPEC 05). */
const CONFIRMATION_MISMATCH_MESSAGE =
  "Escribe el nombre exacto de la empresa para confirmar.";

/**
 * Counts what deleting a client company removes for the delete dialog (SPEC 05,
 * SPEC 06). A client company has no templates, so `templates` is always 0.
 *
 * @param id - UUID of the company.
 * @returns The number of clients, or a user-facing error when the id is not valid.
 * @throws The Supabase error when the count query fails.
 */
export async function countClientCompanyContents(
  id: string,
): Promise<ActionResult<CompanyContents>> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const clients = await countClients({ clientCompanyId: validId.data });
  return { ok: true, data: { clients, templates: 0 } };
}

/**
 * Permanently deletes a client company and the clients that belong to it
 * (SPEC 05, BR-13). When the company has clients at confirm time, the typed
 * name must match exactly, even if the dialog showed no clients.
 *
 * @param id - UUID of the company.
 * @param confirmName - The name the user typed in the confirmation field.
 * @returns The clients deleted with the company, or a user-facing error.
 * @throws The Supabase error when a query fails.
 * @see BR-13
 */
export async function deleteClientCompany(
  id: string,
  confirmName: string,
): Promise<ActionResult<CompanyContents>> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const company = await getClientCompany(validId.data);
  if (!company) return { ok: false, error: NOT_FOUND_MESSAGE };

  const clientCount = await countClients({ clientCompanyId: company.id });
  if (
    needsTypedConfirmation({ clients: clientCount, templates: 0 }) &&
    !isConfirmationMatch(confirmName, company.name)
  )
    return { ok: false, error: CONFIRMATION_MISMATCH_MESSAGE };

  const deletedClients = await removeClientCompany(company.id);
  if (deletedClients === null) return { ok: false, error: NOT_FOUND_MESSAGE };

  revalidatePath("/client-companies");
  revalidatePath("/clients");
  return { ok: true, data: { clients: deletedClients, templates: 0 } };
}
