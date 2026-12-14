/**
 * List of clients at `/clients`: search by name, filters (birth month, internal
 * company, client company, status), server-side pagination, a table on desktop
 * and stacked cards on phones.
 *
 * @see SPEC 04, "On the list"
 */
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";

import { PaginationLinks } from "@/components/pagination-links";
import { SearchBox } from "@/components/search-box";
import { StatusFilterLinks } from "@/components/status-filter";
import { buttonVariants } from "@/components/ui/button";
import {
  listClients,
  listSelectableCompanies,
  NO_CLIENT_COMPANY,
} from "@/lib/db/clients";
import {
  getTotalPages,
  parseMonth,
  parsePage,
  parseStatusFilter,
} from "@/lib/list-params";

import { ClientFilters } from "./_components/client-filters";
import { ClientCards, ClientTable } from "./_components/client-table";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Clientes · InnovaBirthday",
};

/**
 * Reads a company id from the URL. Only a valid UUID counts; anything else
 * (missing, repeated, text) is ignored, as an unknown status is.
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
 * Renders the list. Reads `q`, `status`, `month`, `internalCompany`,
 * `clientCompany` and `page` from the URL, so every view can be shared.
 *
 * @param props.searchParams - The URL parameters, as a promise (Next.js 16).
 */
export default async function ClientsPage(props: PageProps<"/clients">) {
  const params = await props.searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const status = parseStatusFilter(params.status);
  const month = parseMonth(params.month);
  const internalCompany = parseCompanyParam(params.internalCompany);
  const clientCompany =
    params.clientCompany === NO_CLIENT_COMPANY
      ? NO_CLIENT_COMPANY
      : parseCompanyParam(params.clientCompany);

  const [list, companies] = await Promise.all([
    listClients({
      q,
      status,
      month,
      internalCompany,
      clientCompany,
      page: parsePage(params.page),
    }),
    listSelectableCompanies(),
  ]);
  const totalPages = getTotalPages(list.total);

  // Filters other than the search and the status, kept by every control on the page.
  const keep = {
    month: month ? String(month) : "",
    internalCompany: internalCompany ?? "",
    clientCompany: clientCompany ?? "",
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Clientes</h1>
        <Link href="/clients/new" className={buttonVariants()}>
          Agregar
        </Link>
      </header>

      <div className="flex flex-col gap-4">
        <SearchBox basePath="/clients" q={q} status={status} keep={keep} />
        <StatusFilterLinks
          basePath="/clients"
          q={q}
          status={status}
          keep={keep}
        />
        <ClientFilters
          q={q}
          status={status}
          month={month}
          internalCompany={internalCompany}
          clientCompany={clientCompany}
          companies={companies}
        />
      </div>

      {list.rows.length === 0 ? (
        <EmptyState
          q={q}
          filtered={month !== undefined || !!internalCompany || !!clientCompany}
        />
      ) : (
        <>
          <ClientTable rows={list.rows} />
          <ClientCards rows={list.rows} />
          <PaginationLinks
            basePath="/clients"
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
 * @param props.q - The search term; empty when there is none.
 * @param props.filtered - Whether a month or company filter is applied.
 */
function EmptyState({ q, filtered }: { q: string; filtered: boolean }) {
  if (q) {
    return (
      <p className="text-muted-foreground">No hay resultados para «{q}».</p>
    );
  }
  if (filtered) {
    return (
      <p className="text-muted-foreground">
        No hay resultados con estos filtros.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-muted-foreground">No hay clientes.</p>
      <Link
        href="/clients/new"
        className={buttonVariants({ variant: "outline" })}
      >
        Agregar cliente
      </Link>
    </div>
  );
}
