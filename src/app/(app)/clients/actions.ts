/**
 * Server Actions for clients: create and update from the form, deactivate and
 * reactivate from the list, and delete permanently (SPEC 05). Each one checks
 * the session, validates its input with Zod, checks that the companies involved
 * are active, and refreshes the list. Expected failures come back as values.
 *
 * @see SPEC 04, "Form state"
 */
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";
import {
  type ClientValues,
  getClient,
  insertClient,
  listSelectableCompanies,
  removeClient,
  setClientActive,
  updateClient as updateClientRow,
} from "@/lib/db/clients";

import { type ClientInput, clientSchema, type Gender } from "./schema";

/** The client form fields as the user typed them (sex already narrowed). */
export type ClientFormValues = {
  fullName: string;
  birthDate: string;
  gender: Gender;
  internalCompanyId: string;
  clientCompanyId: string;
  email: string;
  phone: string;
  notes: string;
};

/**
 * What the form shows after a save: the typed values (kept), a message per
 * field, a general error, or `ok` when the client was saved.
 */
export type ClientFormState = {
  values: ClientFormValues;
  fieldErrors?: Partial<Record<keyof ClientFormValues, string>>;
  error?: string;
  ok?: true;
};

/** Names of the form fields, in the same order as {@link ClientFormValues}. */
const FORM_FIELDS = [
  "fullName",
  "birthDate",
  "gender",
  "internalCompanyId",
  "clientCompanyId",
  "email",
  "phone",
  "notes",
] as const;

/** Message for an id that does not match any client. */
const NOT_FOUND_MESSAGE = "No se encontró el cliente.";

/**
 * Reads every form field as text. Missing fields become `''`.
 *
 * @param formData - The submitted form.
 * @returns The raw text of each field.
 */
function readForm(formData: FormData): Record<string, string> {
  return Object.fromEntries(
    FORM_FIELDS.map((name) => [name, String(formData.get(name) ?? "")]),
  );
}

/**
 * Turns the raw text of the form into the typed values kept in the state.
 * A sex value that is not one of the three options falls back to
 * "Sin especificar"; the schema still rejects it when saving.
 *
 * @param raw - The raw text of each field.
 * @returns The typed values to show again after an error.
 */
function toFormValues(raw: Record<string, string>): ClientFormValues {
  const gender = ["female", "male", "unspecified"].includes(raw.gender)
    ? (raw.gender as Gender)
    : "unspecified";
  return { ...raw, gender } as ClientFormValues;
}

/**
 * Keeps the first message of each field from a Zod error.
 *
 * @param error - The error from `clientSchema.safeParse`.
 * @returns One message per field that failed.
 */
function fieldErrorsFrom(
  error: z.ZodError,
): Partial<Record<keyof ClientFormValues, string>> {
  const errors: Partial<Record<keyof ClientFormValues, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in errors)) {
      errors[field as keyof ClientFormValues] = issue.message;
    }
  }
  return errors;
}

/**
 * Checks that the chosen companies are active. An inactive company (for
 * example from a forged form post) is refused and nothing is saved.
 *
 * @param input - The parsed form values.
 * @returns One message per company that is not active; empty when both are.
 * @throws The Supabase error when the company lists cannot be loaded.
 */
async function companyFieldErrors(
  input: ClientInput,
): Promise<Partial<Record<keyof ClientFormValues, string>>> {
  const companies = await listSelectableCompanies();
  const errors: Partial<Record<keyof ClientFormValues, string>> = {};

  if (!companies.internal.some((c) => c.id === input.internalCompanyId))
    errors.internalCompanyId = "Elige una empresa interna activa.";
  if (
    input.clientCompanyId &&
    !companies.client.some((c) => c.id === input.clientCompanyId)
  )
    errors.clientCompanyId = "Elige una empresa cliente activa.";

  return errors;
}

/**
 * Validates the form and the companies. Returns the parsed input, or the
 * state to show with the messages.
 *
 * @param raw - The raw text of each field.
 * @returns `ok` with the parsed input, or `ok: false` with the state to show.
 * @throws The Supabase error when the company lists cannot be loaded.
 */
async function checkClient(
  raw: Record<string, string>,
): Promise<
  { ok: true; input: ClientInput } | { ok: false; state: ClientFormState }
> {
  const parsed = clientSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      state: {
        values: toFormValues(raw),
        fieldErrors: fieldErrorsFrom(parsed.error),
      },
    };
  }

  const fieldErrors = await companyFieldErrors(parsed.data);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, state: { values: toFormValues(raw), fieldErrors } };
  }

  return { ok: true, input: parsed.data };
}

/**
 * Converts the parsed form values into the database shape.
 *
 * @param input - The parsed form values.
 * @returns The values for `clients` (no id, active or timestamps).
 */
function toClientValues(input: ClientInput): ClientValues {
  return {
    full_name: input.fullName,
    birth_date: input.birthDate,
    gender: input.gender,
    internal_company_id: input.internalCompanyId,
    client_company_id: input.clientCompanyId,
    email: input.email,
    phone: input.phone,
    notes: input.notes,
  };
}

/**
 * Creates a client from the "Nuevo cliente" form.
 *
 * @param _previous - The form's previous state (unused; required by `useActionState`).
 * @param formData - The submitted form.
 * @returns The state to show: field errors, or `ok` when saved.
 * @throws The Supabase error when the insert fails.
 */
export async function createClient(
  _previous: ClientFormState,
  formData: FormData,
): Promise<ClientFormState> {
  await requireUser();
  const raw = readForm(formData);

  const checked = await checkClient(raw);
  if (!checked.ok) return checked.state;

  await insertClient(toClientValues(checked.input));
  revalidatePath("/clients");
  return { values: toFormValues(raw), ok: true };
}

/**
 * Updates a client from the "Editar cliente" form.
 *
 * @param id - UUID of the client, bound by the form.
 * @param _previous - The form's previous state (unused; required by `useActionState`).
 * @param formData - The submitted form.
 * @returns The state to show: field errors, a general error, or `ok`.
 * @throws The Supabase error when a query fails.
 */
export async function updateClient(
  id: string,
  _previous: ClientFormState,
  formData: FormData,
): Promise<ClientFormState> {
  await requireUser();
  const raw = readForm(formData);

  const validId = z.uuid().safeParse(id);
  if (!validId.success)
    return { values: toFormValues(raw), error: NOT_FOUND_MESSAGE };

  const checked = await checkClient(raw);
  if (!checked.ok) return checked.state;

  if (!(await getClient(validId.data)))
    return { values: toFormValues(raw), error: NOT_FOUND_MESSAGE };

  await updateClientRow(validId.data, toClientValues(checked.input));
  revalidatePath("/clients");
  return { values: toFormValues(raw), ok: true };
}

/**
 * Deactivates a client (soft delete, BR-13). The confirmation dialog is shown
 * by the caller.
 *
 * @param id - UUID of the client.
 * @returns `ok`, or a user-facing error in Spanish when the id is not valid.
 * @throws The Supabase error when the update fails.
 */
export async function deactivateClient(id: string): Promise<ActionResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  await setClientActive(validId.data, false);
  revalidatePath("/clients");
  return { ok: true, data: undefined };
}

/**
 * Reactivates a client. It is refused when one of its companies is no longer
 * active, so an active client never points to an inactive company.
 *
 * @param id - UUID of the client.
 * @returns `ok`, or a user-facing error in Spanish naming the inactive company.
 * @throws The Supabase error when a query fails.
 */
export async function reactivateClient(id: string): Promise<ActionResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const client = await getClient(validId.data);
  if (!client) return { ok: false, error: NOT_FOUND_MESSAGE };

  const companies = await listSelectableCompanies();
  if (!companies.internal.some((c) => c.id === client.internal_company_id)) {
    return {
      ok: false,
      error: `No se puede reactivar: la empresa interna «${client.internal_company.name}» está inactiva. Reactívala primero.`,
    };
  }
  if (
    client.client_company &&
    !companies.client.some((c) => c.id === client.client_company_id)
  ) {
    return {
      ok: false,
      error: `No se puede reactivar: la empresa cliente «${client.client_company.name}» está inactiva. Reactívala primero.`,
    };
  }

  await setClientActive(validId.data, true);
  revalidatePath("/clients");
  return { ok: true, data: undefined };
}

/**
 * Permanently deletes a client (SPEC 05, BR-13). The caller shows the
 * confirmation dialog first; the deletion is not undoable.
 *
 * @param id - UUID of the client.
 * @returns `ok`, or a user-facing error in Spanish when no client has that id.
 * @throws The Supabase error when the delete fails.
 * @see BR-13
 */
export async function deleteClient(id: string): Promise<ActionResult> {
  await requireUser();

  const validId = z.uuid().safeParse(id);
  if (!validId.success) return { ok: false, error: NOT_FOUND_MESSAGE };

  const deleted = await removeClient(validId.data);
  if (!deleted) return { ok: false, error: NOT_FOUND_MESSAGE };

  revalidatePath("/clients");
  return { ok: true, data: undefined };
}
