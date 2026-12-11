/**
 * Status filter for the internal companies list: three links (Activas,
 * Inactivas, Todas) that keep the search term and go back to page 1.
 */
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { buildListHref, type StatusFilter } from "@/lib/list-params";

/** The filter options, in display order, with their Spanish labels. */
const OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "active", label: "Activas" },
  { value: "inactive", label: "Inactivas" },
  { value: "all", label: "Todas" },
];

/**
 * Renders the status filter links; the current one is highlighted and marked
 * with `aria-current`.
 *
 * @param props.q - The current search term, kept in each link.
 * @param props.status - The filter currently applied.
 */
export function StatusFilterLinks({
  q,
  status,
}: {
  q: string;
  status: StatusFilter;
}) {
  return (
    <nav aria-label="Filtrar por estado" className="flex gap-1">
      {OPTIONS.map((option) => {
        const current = option.value === status;
        return (
          <Link
            key={option.value}
            href={buildListHref("/internal-companies", {
              q,
              status: option.value,
            })}
            aria-current={current ? "page" : undefined}
            className={buttonVariants({
              size: "sm",
              variant: current ? "secondary" : "ghost",
            })}
          >
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
}
