/**
 * List of greeting templates at `/templates`: search by name, status filter,
 * internal company and audience filters, server-side pagination, a table on
 * desktop and stacked cards on phones.
 *
 * @see SPEC 06, "On the list"
 */
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";

import { PaginationLinks } from "@/components/pagination-links";
import { SearchBox } from "@/components/search-box";
import { buttonVariants } from "@/components/ui/button";
import { StatusFilterLinks } from "@/components/status-filter";
import { listSelectableCompanies } from "@/lib/db/clients";
import { listTemplates } from "@/lib/db/templates";
import {
  getTotalPages,
  parseAudience,
  parsePage,
  parseStatusFilter,
} from "@/lib/list-params";

import { TemplateCards, TemplateTable } from "./_components/template-table";
import { TemplateFilters } from "./_components/template-filters";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Plantillas · InnovaBirthday",
};

/**
 * Reads an internal company id from the URL. Only a valid UUID counts;
 * anything else is ignored, as an unknown status is.
 *
 * @param raw - The URL parameter as Next.js gives it.
 * @returns The company id, or `undefined` to ignore the filter.
 */
function parseCompanyParam(
  raw: string | string[] | undefined,
): string | undefined {
  if (typeof raw !== "string") return undefined;
  return z.uuid().safeParse(raw).success ? raw : undefined;
}

/**
 * Renders the list. Reads `q`, `status`, `internalCompany`, `audience` and
 * `page` from the URL, so every view can be shared.
 *
 * @param props.searchParams - The URL parameters, as a promise (Next.js 16).
 */
export default async function TemplatesPage(props: PageProps<"/templates">) {
  const params = await props.searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const status = parseStatusFilter(params.status);
  const internalCompany = parseCompanyParam(params.internalCompany);
  const audience = parseAudience(params.audience);

  const [list, companies] = await Promise.all([
    listTemplates({
      q,
      status,
      internalCompany,
      audience,
      page: parsePage(params.page),
    }),
    listSelectableCompanies(),
  ]);
  const totalPages = getTotalPages(list.total);
  // Filters other than the search and the status, kept by every control on the page.
  const keep = {
    internalCompany: internalCompany ?? "",
    audience: audience ?? "",
  };
  const filtered =
    q !== "" || internalCompany !== undefined || audience !== undefined;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Plantillas</h1>
        <Link href="/templates/new" className={buttonVariants()}>
          Agregar
        </Link>
      </header>

      <div className="flex flex-col gap-4">
        <SearchBox basePath="/templates" q={q} status={status} keep={keep} />
        <StatusFilterLinks
          basePath="/templates"
          q={q}
          status={status}
          keep={keep}
        />
        <TemplateFilters
          q={q}
          status={status}
          internalCompany={internalCompany}
          audience={audience}
          companies={companies.internal}
        />
      </div>

      {list.rows.length === 0 ? (
        <EmptyState filtered={filtered} />
      ) : (
        <>
          <TemplateTable rows={list.rows} />
          <TemplateCards rows={list.rows} />
          <PaginationLinks
            basePath="/templates"
            q={q}
            status={status}
            page={list.page}
            totalPages={totalPages}
            keep={keep}
          />
        </>
      )}
    </div>
  );
}

/**
 * Message for an empty list: "no results" when a search or a filter is applied,
 * otherwise the empty state with the main action.
 *
 * @param props.filtered - Whether a search term or a filter is applied.
 */
function EmptyState({ filtered }: { filtered: boolean }) {
  if (filtered) {
    return <p className="text-muted-foreground">No hay resultados.</p>;
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-muted-foreground">No hay plantillas.</p>
      <Link
        href="/templates/new"
        className={buttonVariants({ variant: "outline" })}
      >
        Agregar plantilla
      </Link>
    </div>
  );
}
