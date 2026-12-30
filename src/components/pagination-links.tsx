/**
 * Pagination for the client and internal company lists: "Anterior" / "Siguiente"
 * links and the "Página N de M" label. Each link keeps the search term and filter.
 */
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { buildListHref, type StatusFilter } from "@/lib/list-params";

/**
 * Renders the pager. The direction that does not exist is shown as a disabled
 * button instead of a link.
 *
 * @param props.basePath - The list path the links point to, e.g. `/internal-companies`.
 * @param props.q - The current search term, kept in each link.
 * @param props.status - The current status filter, kept in each link. Omit it
 *   for lists with no active or inactive rows (Historial).
 * @param props.page - The page being shown (1-based).
 * @param props.totalPages - Total number of pages, at least 1.
 * @param props.keep - Other URL parameters to keep in each link.
 */
export function PaginationLinks({
  basePath,
  q,
  status,
  page,
  totalPages,
  keep,
}: {
  basePath: string;
  q: string;
  status?: StatusFilter;
  page: number;
  totalPages: number;
  keep?: Record<string, string>;
}) {
  const previousHref = buildListHref(basePath, {
    q,
    status,
    page: page - 1,
    keep,
  });
  const nextHref = buildListHref(basePath, {
    q,
    status,
    page: page + 1,
    keep,
  });
  const linkClass = buttonVariants({ variant: "outline", size: "sm" });

  return (
    <nav
      aria-label="Paginación"
      className="flex items-center justify-between gap-2"
    >
      {page > 1 ? (
        <Link href={previousHref} className={linkClass}>
          Anterior
        </Link>
      ) : (
        <Button variant="outline" size="sm" disabled>
          Anterior
        </Button>
      )}
      <span className="text-sm text-muted-foreground">
        Página {page} de {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={nextHref} className={linkClass}>
          Siguiente
        </Link>
      ) : (
        <Button variant="outline" size="sm" disabled>
          Siguiente
        </Button>
      )}
    </nav>
  );
}
