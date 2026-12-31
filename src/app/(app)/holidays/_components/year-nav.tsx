/**
 * "Anterior" and "Siguiente" links around the year of the Feriados list. Plain
 * links, so it works without JavaScript. The links stop at the first and last
 * year the URL accepts.
 *
 * @see SPEC 12, "Screen"
 */
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { FIRST_YEAR, LAST_YEAR } from "@/lib/birthday-params";

/**
 * Renders the previous link, the year and the next link.
 *
 * @param props.year - The year on screen.
 */
export function YearNav({ year }: { year: number }) {
  const hasPrevious = year > FIRST_YEAR;
  const hasNext = year < LAST_YEAR;

  return (
    <nav aria-label="Año" className="flex items-center gap-2">
      {hasPrevious ? (
        <Link
          href={`/holidays?year=${year - 1}`}
          className={buttonVariants({ variant: "outline" })}
        >
          Anterior
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className={buttonVariants({ variant: "outline" }) + " opacity-50"}
        >
          Anterior
        </span>
      )}

      <span className="px-2 text-lg font-semibold">{year}</span>

      {hasNext ? (
        <Link
          href={`/holidays?year=${year + 1}`}
          className={buttonVariants({ variant: "outline" })}
        >
          Siguiente
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className={buttonVariants({ variant: "outline" }) + " opacity-50"}
        >
          Siguiente
        </span>
      )}
    </nav>
  );
}
