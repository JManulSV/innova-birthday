/**
 * List of client companies at `/client-companies`: search, status filter,
 * server-side pagination, a table on desktop and stacked cards on phones.
 *
 * @see SPEC 03, "Resulting structure" and the list rules in the acceptance criteria
 */
import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PaginationLinks } from "@/components/pagination-links";
import { SearchBox } from "@/components/search-box";
import { StatusFilterLinks } from "@/components/status-filter";
import {
  type ClientCompany,
  listClientCompanies,
} from "@/lib/db/client-companies";
import { getTotalPages, parsePage, parseStatusFilter } from "@/lib/list-params";

import { ClientCompanyRowActions } from "./_components/client-company-row-actions";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Empresas cliente · InnovaBirthday",
};

/**
 * Renders the list. Reads `q`, `status` and `page` from the URL, so every
 * view can be bookmarked and shared.
 *
 * @param props.searchParams - The URL parameters, as a promise (Next.js 16).
 */
export default async function ClientCompaniesPage(
  props: PageProps<"/client-companies">,
) {
  const params = await props.searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const status = parseStatusFilter(params.status);

  const list = await listClientCompanies({
    q,
    status,
    page: parsePage(params.page),
  });
  const totalPages = getTotalPages(list.total);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Empresas cliente</h1>
        <Link href="/client-companies/new" className={buttonVariants()}>
          Agregar
        </Link>
      </header>

      <div className="flex flex-col gap-4">
        <SearchBox basePath="/client-companies" q={q} status={status} />
        <StatusFilterLinks basePath="/client-companies" q={q} status={status} />
      </div>

      {list.rows.length === 0 ? (
        <EmptyState q={q} />
      ) : (
        <>
          <CompanyTable rows={list.rows} />
          <CompanyCards rows={list.rows} />
          <PaginationLinks
            basePath="/client-companies"
            q={q}
            status={status}
            page={list.page}
            totalPages={totalPages}
          />
        </>
      )}
    </div>
  );
}

/**
 * Message for an empty list: "no results" when a search term was used, otherwise
 * the empty state with the main action.
 *
 * @param props.q - The search term; empty when there is none.
 */
function EmptyState({ q }: { q: string }) {
  if (q) {
    return (
      <p className="text-muted-foreground">No hay resultados para «{q}».</p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-muted-foreground">No hay empresas cliente.</p>
      <Link
        href="/client-companies/new"
        className={buttonVariants({ variant: "outline" })}
      >
        Agregar empresa cliente
      </Link>
    </div>
  );
}

/**
 * Desktop table of client companies: name and status, plus the row actions
 * menu. Notes are not shown in the list.
 *
 * @param props.rows - The companies of the current page.
 */
function CompanyTable({ rows }: { rows: ClientCompany[] }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nombre</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>
              <span className="sr-only">Acciones</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((company) => (
            <TableRow key={company.id}>
              <TableCell className="font-medium">{company.name}</TableCell>
              <TableCell>
                <StatusBadge active={company.active} />
              </TableCell>
              <TableCell className="w-12 text-right">
                <ClientCompanyRowActions
                  id={company.id}
                  name={company.name}
                  active={company.active}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Phone version of the list: one card per company, stacked, so nothing scrolls
 * sideways.
 *
 * @param props.rows - The companies of the current page.
 */
function CompanyCards({ rows }: { rows: ClientCompany[] }) {
  return (
    <ul className="flex flex-col gap-2 md:hidden">
      {rows.map((company) => (
        <li key={company.id}>
          <Card>
            <CardContent className="flex items-center justify-between gap-3">
              <span className="font-medium">{company.name}</span>
              <div className="flex items-center gap-2">
                <StatusBadge active={company.active} />
                <ClientCompanyRowActions
                  id={company.id}
                  name={company.name}
                  active={company.active}
                />
              </div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/**
 * The "Activa" / "Inactiva" badge.
 *
 * @param props.active - Whether the company is active.
 */
function StatusBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge variant="secondary">Activa</Badge>
  ) : (
    <Badge variant="outline">Inactiva</Badge>
  );
}
