/**
 * Data access for clients (`clients`). Runs as the signed-in user under RLS,
 * so callers check the session first (pages and Server Actions use
 * `requireUser()`). `listBirthdayClients` also accepts the service role client,
 * for the scheduled task (SPEC 10).
 *
 * @see SPEC 04, "Data access"
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Tables, TablesInsert } from "@/lib/db/database.types";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  getPageRange,
  getTotalPages,
  type StatusFilter,
} from "@/lib/list-params";

/** `?clientCompany=` value that selects clients without a client company. */
export const NO_CLIENT_COMPANY = "none";

/** Columns of a client row, with the names of its two companies. */
const CLIENT_COLUMNS =
  "*, internal_company:internal_companies(name), client_company:client_companies(name)" as const;

/** A client as stored, joined with the names of its internal and client companies. */
export type ClientRow = Tables<"clients"> & {
  internal_company: { name: string };
  client_company: { name: string } | null;
};

/** Values that write a client: the validated form values, in database shape. */
export type ClientValues = Omit<
  TablesInsert<"clients">,
  "id" | "active" | "birth_month" | "created_at" | "updated_at"
>;

/** Parameters of the list. `clientCompany` is a company id, `NO_CLIENT_COMPANY`, or undefined. */
export type ListClientsParams = {
  q: string;
  status: StatusFilter;
  month: number | undefined;
  internalCompany: string | undefined;
  clientCompany: string | undefined;
  page: number;
};

/** One page of the list, with the total number of matching rows. */
export type ClientList = {
  rows: ClientRow[];
  total: number;
  /** The page actually shown; it can be lower than requested. */
  page: number;
};

/** One option of a company selector. */
export type CompanyOption = { id: string; name: string };

/**
 * Escapes the LIKE wildcards (`%`, `_`) and the escape character itself, so
 * the search term matches literally. Same rule as the company lists (SPEC 02).
 *
 * @param term - Raw text typed by the user.
 * @returns The term, ready to use inside `ilike`.
 */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/**
 * Counts the clients that match the list parameters (the page is not used).
 *
 * @param params - Filters and search term.
 * @returns The number of matching rows.
 * @throws The Supabase error when the query fails.
 */
async function countMatches(params: ListClientsParams): Promise<number> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("clients")
    .select("id", { count: "exact", head: true });

  if (params.status !== "all")
    query = query.eq("active", params.status === "active");
  if (params.month !== undefined) query = query.eq("birth_month", params.month);
  if (params.internalCompany)
    query = query.eq("internal_company_id", params.internalCompany);
  if (params.clientCompany === NO_CLIENT_COMPANY)
    query = query.is("client_company_id", null);
  else if (params.clientCompany)
    query = query.eq("client_company_id", params.clientCompany);

  const term = params.q.trim();
  if (term) query = query.ilike("full_name", `%${escapeLike(term)}%`);

  const { count, error } = await query;
  if (error) throw error;

  return count ?? 0;
}

/**
 * Loads the rows of one page, sorted by full name. The page must already be
 * within range (see {@link listClients}).
 *
 * @param params - Filters, search term and page to load.
 * @returns The rows of that page.
 * @throws The Supabase error when the query fails.
 */
async function fetchRows(params: ListClientsParams): Promise<ClientRow[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase.from("clients").select(CLIENT_COLUMNS);

  if (params.status !== "all")
    query = query.eq("active", params.status === "active");
  if (params.month !== undefined) query = query.eq("birth_month", params.month);
  if (params.internalCompany)
    query = query.eq("internal_company_id", params.internalCompany);
  if (params.clientCompany === NO_CLIENT_COMPANY)
    query = query.is("client_company_id", null);
  else if (params.clientCompany)
    query = query.eq("client_company_id", params.clientCompany);

  const term = params.q.trim();
  if (term) query = query.ilike("full_name", `%${escapeLike(term)}%`);

  const { from, to } = getPageRange(params.page);
  const { data, error } = await query
    .order("full_name", { ascending: true })
    .range(from, to);
  if (error) throw error;

  return data;
}

/**
 * Lists clients for the list screen. The total is counted first and the
 * requested page is clamped to the last one, so a page past the end shows the
 * last page. The returned `page` says which one.
 *
 * @param params - Filters, search term and requested page.
 * @returns The rows of the page shown, the total and that page number.
 * @throws The Supabase error when a query fails.
 */
export async function listClients(
  params: ListClientsParams,
): Promise<ClientList> {
  const total = await countMatches(params);
  const page = Math.min(params.page, getTotalPages(total));
  const rows = await fetchRows({ ...params, page });

  return { rows, total, page };
}

/**
 * Loads one client by id, with its company names.
 *
 * @param id - UUID of the client (validate it before calling).
 * @returns The client, or `null` when there is no row with that id.
 * @throws The Supabase error when the query fails.
 */
export async function getClient(id: string): Promise<ClientRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("clients")
    .select(CLIENT_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;

  return data;
}

/**
 * Inserts a client. The caller validates the values first.
 *
 * @param input - Validated values in database shape.
 * @returns Nothing on success.
 * @throws The Supabase error when the insert fails.
 */
export async function insertClient(input: ClientValues): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("clients").insert(input);
  if (error) throw error;
}

/**
 * Updates the editable fields of a client. The caller validates the values first.
 *
 * @param id - UUID of the client.
 * @param input - Validated values in database shape.
 * @returns Nothing on success.
 * @throws The Supabase error when the update fails.
 */
export async function updateClient(
  id: string,
  input: ClientValues,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("clients").update(input).eq("id", id);
  if (error) throw error;
}

/**
 * Sets the active flag of a client (soft delete, BR-13).
 *
 * @param id - UUID of the client.
 * @param active - `false` to deactivate, `true` to reactivate.
 * @returns Nothing on success.
 * @throws The Supabase error when the update fails.
 */
export async function setClientActive(
  id: string,
  active: boolean,
): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("clients")
    .update({ active })
    .eq("id", id);
  if (error) throw error;
}

/**
 * Counts the active clients of one company. Used by BR-12: a company with
 * active clients cannot be deactivated.
 *
 * @param company - Either the internal or the client company to count for.
 * @returns The number of active clients linked to that company.
 * @throws The Supabase error when the query fails.
 * @see BR-12
 */
export async function countActiveClients(
  company: { internalCompanyId: string } | { clientCompanyId: string },
): Promise<number> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("active", true);

  query =
    "internalCompanyId" in company
      ? query.eq("internal_company_id", company.internalCompanyId)
      : query.eq("client_company_id", company.clientCompanyId);

  const { count, error } = await query;
  if (error) throw error;

  return count ?? 0;
}

/**
 * Loads the active internal and client companies for the form selectors,
 * sorted by name. Inactive companies are not offered for new links.
 *
 * @returns The two option lists.
 * @throws The Supabase error when a query fails.
 */
export async function listSelectableCompanies(): Promise<{
  internal: CompanyOption[];
  client: CompanyOption[];
}> {
  const supabase = await createSupabaseServerClient();
  const [internal, client] = await Promise.all([
    supabase
      .from("internal_companies")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("client_companies")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
  ]);
  if (internal.error) throw internal.error;
  if (client.error) throw client.error;

  return { internal: internal.data, client: client.data };
}

/**
 * Permanently deletes a client (SPEC 05). Clients have no dependent rows, so
 * a plain delete is enough. Deleting a company's clients goes through its
 * company function instead (see `removeInternalCompany`).
 *
 * @param id - UUID of the client (validate it before calling).
 * @returns `true` when a row was deleted, `false` when no row has that id.
 * @throws The Supabase error when the delete fails.
 * @see BR-13
 */
export async function removeClient(id: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("clients")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;

  return data.length > 0;
}

/**
 * Counts the clients of one company, active and inactive. The delete dialog
 * uses it to show how many clients a company deletion will remove.
 *
 * @param company - Either the internal or the client company to count for.
 * @returns The number of clients linked to that company.
 * @throws The Supabase error when the query fails.
 * @see SPEC 05, "Data access"
 */
export async function countClients(
  company: { internalCompanyId: string } | { clientCompanyId: string },
): Promise<number> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("clients")
    .select("id", { count: "exact", head: true });

  query =
    "internalCompanyId" in company
      ? query.eq("internal_company_id", company.internalCompanyId)
      : query.eq("client_company_id", company.clientCompanyId);

  const { count, error } = await query;
  if (error) throw error;

  return count ?? 0;
}

/**
 * Lists the active clients whose birth month is one of `months`, for the
 * Cumpleaños screen. The page keeps the ones whose birthday falls inside its
 * period (see `groupByBirthday`). Sorted by full name.
 *
 * @param params.months - Month numbers from 1 to 12.
 * @param params.internalCompany - Only clients of this internal company, when given.
 * @param db - Supabase client to read with; the signed-in user's session when
 *   not given. The scheduled task passes the service role client (SPEC 10).
 * @returns The matching clients.
 * @throws The Supabase error when the query fails, or an Error when the query
 *   returned fewer rows than exist, so no birthday is left out silently.
 * @see SPEC 08, "Data access"
 */
export async function listBirthdayClients(
  params: { months: number[]; internalCompany?: string },
  db?: SupabaseClient<Database>,
): Promise<ClientRow[]> {
  const supabase = db ?? (await createSupabaseServerClient());
  let query = supabase
    .from("clients")
    .select(CLIENT_COLUMNS, { count: "exact" })
    .eq("active", true)
    .in("birth_month", params.months);
  if (params.internalCompany)
    query = query.eq("internal_company_id", params.internalCompany);

  const { data, count, error } = await query.order("full_name", {
    ascending: true,
  });
  if (error) throw error;
  if ((count ?? 0) > data.length) {
    throw new Error(
      `The birthday query returned ${data.length} of ${count} clients.`,
    );
  }

  return data;
}
