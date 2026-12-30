/**
 * Pure helpers that read list parameters (`?status=`, `?page=`, `?audience=`)
 * from the URL and turn them into a page range for the database. No I/O.
 *
 * @see SPEC 02, "List parameters"
 */
import { AUDIENCES, type Audience } from "@/lib/domain/template-audience";
import { z } from "zod";

/** Rows per page in every list of the app. */
export const PAGE_SIZE = 25;

/** Which rows a list shows, by active state. */
export type StatusFilter = "active" | "inactive" | "all";

/**
 * Inclusive, 0-based row range for a page, as used by Supabase `.range()`.
 */
export type PageRange = { from: number; to: number };

/**
 * Reads the status filter from the URL. Anything unknown, missing or
 * repeated falls back to `'active'`, the default view.
 *
 * @param raw - The `status` search parameter as Next.js gives it.
 * @returns The filter to apply.
 */
export function parseStatusFilter(
  raw: string | string[] | undefined,
): StatusFilter {
  if (raw === "inactive" || raw === "all") return raw;
  return "active";
}

/**
 * Reads the page number from the URL. Only a positive whole number counts;
 * anything else (missing, repeated, zero, negative, decimal, text) is page 1.
 *
 * @param raw - The `page` search parameter as Next.js gives it.
 * @returns A page number starting at 1.
 */
export function parsePage(raw: string | string[] | undefined): number {
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) return 1;
  const page = Number(raw);
  return Number.isSafeInteger(page) ? page : 1;
}

/**
 * Reads the birth month filter from the URL. Only `"1"` to `"12"` count;
 * anything else (missing, repeated, zero, 13, text) means all months.
 *
 * @param raw - The `month` search parameter as Next.js gives it.
 * @returns The month from 1 to 12, or `undefined` for all months.
 * @see SPEC 04, "List parameters"
 */
export function parseMonth(
  raw: string | string[] | undefined,
): number | undefined {
  if (typeof raw !== "string" || !/^(1[0-2]|[1-9])$/.test(raw))
    return undefined;
  return Number(raw);
}

/**
 * Reads the audience filter from the URL. Only `female`, `male` or
 * `universal` count; anything else (missing, repeated, unknown) means all audiences.
 *
 * @param raw - The `audience` search parameter as Next.js gives it.
 * @returns The audience, or `undefined` for all audiences.
 * @see SPEC 06, "List parameters"
 */
export function parseAudience(
  raw: string | string[] | undefined,
): Audience | undefined {
  if (typeof raw !== "string") return undefined;
  return AUDIENCES.find((audience) => audience === raw);
}

/**
 * Row range for one page, inclusive and 0-based, for Supabase `.range()`.
 *
 * @param page - Page number starting at 1.
 * @returns `from` and `to` indexes, e.g. page 2 gives 25 to 49.
 */
export function getPageRange(page: number): PageRange {
  const from = (page - 1) * PAGE_SIZE;
  return { from, to: from + PAGE_SIZE - 1 };
}

/**
 * Number of pages for a row count. An empty list still has one page, so the
 * "Página 1 de 1" label is always valid.
 *
 * @param total - Number of matching rows.
 * @returns At least 1.
 */
export function getTotalPages(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

/**
 * Builds a list URL for links and forms. Empty values are left out, so the
 * URL stays short and the defaults apply.
 *
 * @param pathname - The list route, e.g. `/internal-companies`.
 * @param params - The values to keep in the URL. `undefined` or `''` is omitted.
 *   `keep` holds other parameters of the same list, such as `month`.
 * @returns The path with its query string, e.g. `/internal-companies?q=ana&page=2`.
 */
export function buildListHref(
  pathname: string,
  params: {
    q?: string;
    status?: StatusFilter;
    page?: number;
    keep?: Record<string, string>;
  },
): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.status) search.set("status", params.status);
  if (params.page !== undefined) search.set("page", String(params.page));
  for (const [name, value] of Object.entries(params.keep ?? {})) {
    if (value) search.set(name, value);
  }

  const query = search.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Reads a company id from the URL. Only a valid UUID counts; anything else
 * (missing, repeated, text) is ignored, as an unknown status is.
 *
 * @param raw - The URL parameter as Next.js gives it.
 * @returns The company id, or `undefined` to ignore the filter.
 * @see SPEC 08, "Birthday parameters"
 */
export function parseCompanyParam(
  raw: string | string[] | undefined,
): string | undefined {
  if (typeof raw !== "string") return undefined;
  return z.uuid().safeParse(raw).success ? raw : undefined;
}

/**
 * Reads the result filter of Historial from the URL. Only `sent` and `failed`
 * count; anything else (missing, repeated, unknown) means all results.
 *
 * @param raw - The `result` search parameter as Next.js gives it.
 * @returns The result, or `undefined` for all results.
 * @see SPEC 11, "List parameters"
 */
export function parseSendResult(
  raw: string | string[] | undefined,
): "sent" | "failed" | undefined {
  if (raw === "sent" || raw === "failed") return raw;
  return undefined;
}

/**
 * Reads the email type filter of Historial from the URL. Only `manual`,
 * `weekly` or `monthly` count; anything else (missing, repeated, unknown,
 * `daily`, which spec 13 adds) means all types.
 *
 * @param raw - The `type` search parameter as Next.js gives it.
 * @returns The type, or `undefined` for all types.
 * @see SPEC 11, "List parameters"
 */
export function parseEmailType(
  raw: string | string[] | undefined,
): "manual" | "weekly" | "monthly" | undefined {
  if (raw === "manual" || raw === "weekly" || raw === "monthly") return raw;
  return undefined;
}
