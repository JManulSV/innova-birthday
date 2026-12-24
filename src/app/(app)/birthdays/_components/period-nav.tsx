/**
 * Navigation of the Cumpleaños screen: the three views, the "Anterior",
 * "Hoy" and "Siguiente" links, and the title of the period. Plain links, so it
 * works without JavaScript. Every link keeps the company filter, and changing
 * the view keeps the date.
 *
 * @see SPEC 08, "Screen"
 */
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { buildBirthdaysHref } from "@/lib/birthday-params";
import { shiftDate, type BirthdayView } from "@/lib/domain/birthday-period";

/** The views in display order, with their Spanish labels. */
const VIEWS: { view: BirthdayView; label: string }[] = [
  { view: "day", label: "Día" },
  { view: "week", label: "Semana" },
  { view: "month", label: "Mes" },
];

/**
 * Renders the view links, the period buttons and the period title.
 *
 * @param props.view - The current view.
 * @param props.date - A date inside the current period, as `YYYY-MM-DD`.
 * @param props.internalCompany - The company filter to keep, if any.
 * @param props.today - Today in Mexico, as `YYYY-MM-DD`; "Hoy" goes to its period.
 * @param props.title - The title of the current period, from `periodTitle`.
 */
export function PeriodNav({
  view,
  date,
  internalCompany,
  today,
  title,
}: {
  view: BirthdayView;
  date: string;
  internalCompany: string | undefined;
  today: string;
  title: string;
}) {
  const current = { view, date, internalCompany };

  return (
    <nav aria-label="Periodo" className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {VIEWS.map((option) => (
          <Link
            key={option.view}
            href={buildBirthdaysHref({ ...current, view: option.view })}
            aria-current={option.view === view ? "page" : undefined}
            className={buttonVariants({
              variant: option.view === view ? "default" : "outline",
            })}
          >
            {option.label}
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={buildBirthdaysHref({
            ...current,
            date: shiftDate(view, date, -1),
          })}
          className={buttonVariants({ variant: "outline" })}
        >
          Anterior
        </Link>
        <Link
          href={buildBirthdaysHref({ ...current, date: today })}
          className={buttonVariants({ variant: "outline" })}
        >
          Hoy
        </Link>
        <Link
          href={buildBirthdaysHref({
            ...current,
            date: shiftDate(view, date, 1),
          })}
          className={buttonVariants({ variant: "outline" })}
        >
          Siguiente
        </Link>
        <h2 className="ml-2 text-lg font-medium">{title}</h2>
      </div>
    </nav>
  );
}
