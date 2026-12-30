/**
 * Data access for greeting templates (`templates`). Runs as the signed-in user
 * under RLS, so callers must check the session first (Server Actions and pages
 * do this with `requireUser()`). Writes that replace the active template go
 * through the `create_template` and `activate_template` functions (SPEC 06).
 * `listAllActiveTemplates` also accepts the service role client, for the
 * scheduled task (SPEC 10).
 *
 * @see SPEC 06, "Data access"
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  Database,
  Json,
  Tables,
  TablesUpdate,
} from "@/lib/db/database.types";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import {
  getPageRange,
  getTotalPages,
  type StatusFilter,
} from "@/lib/list-params";
import type { Audience } from "@/lib/domain/template-audience";
import type { TemplateConfig } from "@/lib/domain/template-config";

/** A template as stored, joined with the name and state of its internal company. */
export type TemplateRow = Tables<"templates"> & {
  internal_company: { name: string; active: boolean };
};

/** Parameters of the list. `internalCompany` is a company id or undefined for all. */
export type ListTemplatesParams = {
  q: string;
  status: StatusFilter;
  internalCompany: string | undefined;
  audience: Audience | undefined;
  page: number;
};

/** One page of the list, with the total number of matching rows. */
export type TemplateList = {
  rows: TemplateRow[];
  total: number;
  /** The page actually shown; it can be lower than requested. */
  page: number;
};

/** Values that create a template. The new template is always active. */
export type TemplateInsertInput = {
  internalCompanyId: string;
  name: string;
  audience: Audience;
  backgroundPath: string;
};

/** Values that update a template. The background is kept when it is not given. */
export type TemplateUpdateInput = {
  name: string;
  background_path?: string;
};

/** Why a write could not replace or activate a template. */
export type TemplateWriteResult =
  { ok: true; id: string } | { ok: false; reason: "conflict" };

/** Why an activation failed: another template is active, or the id does not exist. */
export type TemplateActivateResult =
  { ok: true } | { ok: false; reason: "conflict" | "not-found" };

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
 * Counts the rows that match the list filters (the page is not used).
 *
 * @param params - Search term, status, company and audience filters.
 * @returns The number of matching rows.
 * @throws The Supabase error when the query fails.
 */
async function countMatches(params: ListTemplatesParams): Promise<number> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("templates")
    .select("id", { count: "exact", head: true });

  if (params.status !== "all")
    query = query.eq("active", params.status === "active");
  if (params.internalCompany)
    query = query.eq("internal_company_id", params.internalCompany);
  if (params.audience) query = query.eq("audience", params.audience);

  const term = params.q.trim();
  if (term) query = query.ilike("name", `%${escapeLike(term)}%`);

  const { count, error } = await query;
  if (error) throw error;

  return count ?? 0;
}

/**
 * Loads the rows of one page, sorted by name, with their internal company.
 * The page must already be within range (see {@link listTemplates}).
 *
 * @param params - The list filters and the page to load.
 * @returns The rows of that page.
 * @throws The Supabase error when the query fails.
 */
async function fetchRows(params: ListTemplatesParams): Promise<TemplateRow[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("templates")
    .select("*, internal_company:internal_companies(name, active)");

  if (params.status !== "all")
    query = query.eq("active", params.status === "active");
  if (params.internalCompany)
    query = query.eq("internal_company_id", params.internalCompany);
  if (params.audience) query = query.eq("audience", params.audience);

  const term = params.q.trim();
  if (term) query = query.ilike("name", `%${escapeLike(term)}%`);

  const { from, to } = getPageRange(params.page);
  const { data, error } = await query
    .order("name", { ascending: true })
    .range(from, to);
  if (error) throw error;

  return data;
}

/**
 * Lists templates for the list screen. The total is counted first and the
 * requested page is clamped to the last one, so a page past the end shows the
 * last page. The returned `page` says which one.
 *
 * @param params - The list filters and the requested page.
 * @returns The rows of the page shown, the total and that page number.
 * @throws The Supabase error when a query fails.
 */
export async function listTemplates(
  params: ListTemplatesParams,
): Promise<TemplateList> {
  const total = await countMatches(params);
  const page = Math.min(params.page, getTotalPages(total));
  const rows = await fetchRows({ ...params, page });

  return { rows, total, page };
}

/**
 * Loads one template by id, with its internal company.
 *
 * @param id - UUID of the template (validate it before calling).
 * @returns The template, or `null` when there is no row with that id.
 * @throws The Supabase error when the query fails.
 */
export async function getTemplate(id: string): Promise<TemplateRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("templates")
    .select("*, internal_company:internal_companies(name, active)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;

  return data;
}

/**
 * Lists the active templates of an internal company: the input of template
 * selection (BR-06).
 *
 * @param internalCompanyId - UUID of the internal company (validate it before calling).
 * @returns The active templates, in no particular order.
 * @throws The Supabase error when the query fails.
 */
export async function listActiveTemplates(
  internalCompanyId: string,
): Promise<Tables<"templates">[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("templates")
    .select("*")
    .eq("internal_company_id", internalCompanyId)
    .eq("active", true);
  if (error) throw error;

  return data;
}

/**
 * Finds the active template of a company and audience, to name it in the
 * replace dialog.
 *
 * @param internalCompanyId - UUID of the internal company.
 * @param audience - The audience to look up.
 * @returns The id and name of the active template, or `null` when there is none.
 * @throws The Supabase error when the query fails.
 */
export async function findActiveTemplate(
  internalCompanyId: string,
  audience: Audience,
): Promise<{ id: string; name: string } | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("templates")
    .select("id, name")
    .eq("internal_company_id", internalCompanyId)
    .eq("audience", audience)
    .eq("active", true)
    .maybeSingle();
  if (error) throw error;

  return data;
}

/**
 * Creates an active template. When `replaceId` is given, that template is
 * deactivated in the same transaction, if it has the same company and audience.
 *
 * @param input - The values of the new template.
 * @param replaceId - The active template the user confirmed to replace, if any.
 * @returns `{ ok: true }`, or `{ ok: false, reason: "conflict" }` when another
 *   template is active and was not confirmed.
 * @throws The Supabase error for any failure other than the conflict.
 */
export async function insertTemplate(
  input: TemplateInsertInput,
  replaceId?: string,
): Promise<TemplateWriteResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_template", {
    p_internal_company_id: input.internalCompanyId,
    p_name: input.name,
    p_audience: input.audience,
    p_background_path: input.backgroundPath,
    p_replace_id: replaceId,
  });

  if (error?.code === "23505") return { ok: false, reason: "conflict" };
  if (error) throw error;

  return { ok: true, id: data };
}

/**
 * Updates the name and, when given, the background path of a template.
 * Company and audience are never changed here.
 *
 * @param id - UUID of the template.
 * @param input - The new name and, optionally, the new background path.
 * @returns `true` when a row was updated, `false` when no row has that id.
 * @throws The Supabase error when the update fails.
 */
export async function updateTemplate(
  id: string,
  input: TemplateUpdateInput,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const values: TablesUpdate<"templates"> = { name: input.name };
  if (input.background_path !== undefined)
    values.background_path = input.background_path;

  const { data, error } = await supabase
    .from("templates")
    .update(values)
    .eq("id", id)
    .select("id");
  if (error) throw error;

  return data.length > 0;
}

/**
 * Saves the text settings of a template (SPEC 07).
 *
 * @param id - UUID of the template (validate it before calling).
 * @param config - Settings that already passed `templateConfigSchema`.
 * @returns `true` when the row was updated; `false` when no template has that id.
 * @throws The Supabase error when the query fails.
 */
export async function saveTemplateConfig(
  id: string,
  config: TemplateConfig,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("templates")
    .update({ config: config as Json })
    .eq("id", id)
    .select("id");
  if (error) throw error;

  return data.length > 0;
}

/**
 * Activates a template through the `activate_template` function. When
 * `replaceId` is given, that template is deactivated first, in the same transaction.
 *
 * @param id - UUID of the template to activate.
 * @param replaceId - The active template the user confirmed to replace, if any.
 * @returns `{ ok: true }`; `{ ok: false, reason: "conflict" }` when another
 *   template is active and was not confirmed; `{ ok: false, reason: "not-found" }`
 *   when no template has that id.
 * @throws The Supabase error for any failure other than the conflict.
 */
export async function activateTemplate(
  id: string,
  replaceId?: string,
): Promise<TemplateActivateResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("activate_template", {
    p_id: id,
    p_replace_id: replaceId,
  });

  if (error?.code === "23505") return { ok: false, reason: "conflict" };
  if (error) throw error;
  if (!data) return { ok: false, reason: "not-found" };

  return { ok: true };
}

/**
 * Deactivates a template (soft delete). Its company and audience keep no
 * active template until another one is activated.
 *
 * @param id - UUID of the template.
 * @returns Nothing on success.
 * @throws The Supabase error when the update fails.
 */
export async function deactivateTemplate(id: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("templates")
    .update({ active: false })
    .eq("id", id);
  if (error) throw error;
}

/**
 * Deletes a template row. Its background file is removed by the caller,
 * after this row is gone (SPEC 06, "Files in Storage").
 *
 * @param id - UUID of the template.
 * @returns The background path of the deleted row, or `null` when no row has that id.
 * @throws The Supabase error when the delete fails.
 */
export async function removeTemplate(id: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("templates")
    .delete()
    .eq("id", id)
    .select("background_path");
  if (error) throw error;

  return data[0]?.background_path ?? null;
}

/**
 * Counts the templates of an internal company, active and inactive. Used by
 * the delete dialog, which must warn about every template that will be removed.
 *
 * @param internalCompanyId - UUID of the internal company.
 * @returns The number of templates.
 * @throws The Supabase error when the query fails.
 */
export async function countTemplates(
  internalCompanyId: string,
): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count, error } = await supabase
    .from("templates")
    .select("id", { count: "exact", head: true })
    .eq("internal_company_id", internalCompanyId);
  if (error) throw error;

  return count ?? 0;
}

/**
 * Lists the active templates of every internal company, with only the fields
 * the Cumpleaños screen needs to decide its badges (BR-06).
 *
 * @param db - Supabase client to read with; the signed-in user's session when
 *   not given. The scheduled task passes the service role client (SPEC 10).
 * @returns The company, audience and stored settings of each active template.
 * @throws The Supabase error when the query fails.
 * @see SPEC 08, "Data access"
 */
export async function listAllActiveTemplates(
  db?: SupabaseClient<Database>,
): Promise<
  Pick<Tables<"templates">, "internal_company_id" | "audience" | "config">[]
> {
  const supabase = db ?? (await createSupabaseServerClient());
  const { data, error } = await supabase
    .from("templates")
    .select("internal_company_id, audience, config")
    .eq("active", true);
  if (error) throw error;

  return data;
}
