/**
 * Data access for client companies (`client_companies`). Runs as the
 * signed-in user under RLS, so callers must check the session first (the
 * Server Actions and pages do this with `requireUser()`).
 *
 * @see SPEC 03, "Data access"
 */
import "server-only";

import type { Tables, TablesInsert } from "@/lib/db/database.types";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  getPageRange,
  getTotalPages,
  type StatusFilter,
} from "@/lib/list-params";

/** One row of `client_companies`, as stored. */
export type ClientCompany = Tables<"client_companies">;

/** Values that create or update a client company. `notes` is `null` when empty. */
export type ClientCompanyInput = Pick<
  TablesInsert<"client_companies">,
  "name" | "notes"
>;

/** Parameters of the list: search term, status filter and requested page. */
export type ListClientCompaniesParams = {
  q: string;
  status: StatusFilter;
  page: number;
};

/** One page of the list, with the total number of matching rows. */
export type ClientCompanyList = {
  rows: ClientCompany[];
  total: number;
  /** The page actually shown; it can be lower than requested (see {@link listClientCompanies}). */
  page: number;
};

/**
 * A write that failed because the name is already used (case-insensitively,
 * active or inactive).
 */
export type DuplicateNameResult = {
  ok: false;
  reason: "duplicate";
  /** Whether the company that already has this name is active. */
  existingActive: boolean;
};

/**
 * Escapes the LIKE wildcards (`%`, `_`) and the escape character itself, so
 * the search term matches literally.
 *
 * @param term - Raw text typed by the user.
 * @returns The term, ready to use inside `ilike`.
 */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/**
 * Turns the list parameters into the two filters the queries apply: the
 * active flag (absent for "all") and the LIKE pattern (absent for an empty
 * search). Keeps the count and the page fetch on the same rows.
 *
 * @param params - Search term and status filter (the page is not used).
 * @returns The filters, each `undefined` when it does not apply.
 */
function listFilters(params: ListClientCompaniesParams): {
  active?: boolean;
  pattern?: string;
} {
  const term = params.q.trim();
  return {
    active: params.status === "all" ? undefined : params.status === "active",
    pattern: term ? `%${escapeLike(term)}%` : undefined,
  };
}

/**
 * Counts the rows that match the search term and status filter.
 *
 * @param params - Search term and status filter (the page is not used).
 * @returns The number of matching rows.
 * @throws The Supabase error when the query fails.
 */
async function countMatches(
  params: ListClientCompaniesParams,
): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const filters = listFilters(params);
  let query = supabase
    .from("client_companies")
    .select("id", { count: "exact", head: true });

  if (filters.active !== undefined) query = query.eq("active", filters.active);
  if (filters.pattern) query = query.ilike("name", filters.pattern);

  const { count, error } = await query;
  if (error) throw error;

  return count ?? 0;
}

/**
 * Loads the rows of one page, sorted by name. The page must already be
 * within range (see {@link listClientCompanies}).
 *
 * @param params - Search term, status filter and page to load.
 * @returns The rows of that page.
 * @throws The Supabase error when the query fails.
 */
async function fetchRows(
  params: ListClientCompaniesParams,
): Promise<ClientCompany[]> {
  const supabase = await createSupabaseServerClient();
  const filters = listFilters(params);
  let query = supabase.from("client_companies").select("*");

  if (filters.active !== undefined) query = query.eq("active", filters.active);
  if (filters.pattern) query = query.ilike("name", filters.pattern);

  const { from, to } = getPageRange(params.page);
  const { data, error } = await query
    .order("name", { ascending: true })
    .range(from, to);
  if (error) throw error;

  return data;
}

/**
 * Lists client companies for the list screen. The total is counted first and
 * the requested page is clamped to the last one, so a page past the end shows
 * the last page instead of an empty range. The returned `page` says which one.
 *
 * @param params - Search term, status filter and requested page.
 * @returns The rows of the page shown, the total and that page number.
 * @throws The Supabase error when a query fails.
 */
export async function listClientCompanies(
  params: ListClientCompaniesParams,
): Promise<ClientCompanyList> {
  const total = await countMatches(params);
  const page = Math.min(params.page, getTotalPages(total));
  const rows = await fetchRows({ ...params, page });

  return { rows, total, page };
}

/**
 * Loads one client company by id.
 *
 * @param id - UUID of the company (validate it before calling).
 * @returns The company, or `null` when there is no row with that id.
 * @throws The Supabase error when the query fails.
 */
export async function getClientCompany(
  id: string,
): Promise<ClientCompany | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("client_companies")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;

  return data;
}

/**
 * Looks up which company already uses a name, to explain a duplicate.
 *
 * @param name - The name being saved.
 * @returns Whether the existing company with that name is active. Defaults
 *   to `true` if it disappeared between the failed write and this lookup.
 */
async function findExistingActive(name: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("client_companies")
    .select("active")
    .ilike("name", escapeLike(name))
    .maybeSingle();
  if (error) throw error;

  return data?.active ?? true;
}

/**
 * Creates a client company. A name already in use (any case, active or
 * inactive) is returned as a value, not thrown.
 *
 * @param input - The name and optional notes (`null` when empty).
 * @returns The new company id, or a {@link DuplicateNameResult}.
 * @throws The Supabase error for any failure other than a duplicate name.
 */
export async function insertClientCompany(
  input: ClientCompanyInput,
): Promise<{ ok: true; id: string } | DuplicateNameResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("client_companies")
    .insert({ name: input.name, notes: input.notes })
    .select("id")
    .single();

  if (error?.code === "23505") {
    return {
      ok: false,
      reason: "duplicate",
      existingActive: await findExistingActive(input.name),
    };
  }
  if (error) throw error;

  return { ok: true, id: data.id };
}

/**
 * Updates the name and notes of a client company. A name already used by
 * another company is returned as a value, not thrown.
 *
 * @param id - UUID of the company to update.
 * @param input - The new name and notes (`null` clears them).
 * @returns `ok` on success, `not_found` when no row has that id, or a
 *   {@link DuplicateNameResult}.
 * @throws The Supabase error for any failure other than a duplicate name.
 */
export async function updateClientCompany(
  id: string,
  input: ClientCompanyInput,
): Promise<
  { ok: true } | { ok: false; reason: "not_found" } | DuplicateNameResult
> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("client_companies")
    .update({ name: input.name, notes: input.notes })
    .eq("id", id)
    .select("id");

  if (error?.code === "23505") {
    return {
      ok: false,
      reason: "duplicate",
      existingActive: await findExistingActive(input.name),
    };
  }
  if (error) throw error;
  if (data.length === 0) return { ok: false, reason: "not_found" };

  return { ok: true };
}

/**
 * Sets the active flag of a client company (soft delete, BR-13).
 *
 * @param id - UUID of the company.
 * @param active - `false` to deactivate, `true` to reactivate.
 * @returns Nothing on success.
 * @throws The Supabase error when the update fails.
 */
export async function setClientCompanyActive(
  id: string,
  active: boolean,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("client_companies")
    .update({ active })
    .eq("id", id);
  if (error) throw error;
}

/**
 * Permanently deletes a client company and the clients that belong to it, in
 * one transaction, through the `delete_client_company` function (SPEC 05).
 *
 * @param id - UUID of the company (validate it before calling).
 * @returns The number of clients deleted, or `null` when no company has that id.
 * @throws The Supabase error when the call fails.
 * @see BR-13
 */
export async function removeClientCompany(id: string): Promise<number | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("delete_client_company", {
    p_id: id,
  });
  if (error) throw error;

  return data;
}
