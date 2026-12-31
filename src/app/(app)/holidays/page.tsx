/**
 * Feriados at `/holidays`: every holiday of one year, by date, with its type.
 * Desktop shows a table and phones show stacked cards. The year comes from the
 * `year` parameter; anything else is the current year in Mexico.
 *
 * @see SPEC 12, "Screen"
 */
import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

import { parseBirthdayYear } from "@/lib/birthday-params";
import { listHolidays } from "@/lib/db/holidays";
import { todayInMexico } from "@/lib/domain/mexico-date";

import { YearNav } from "./_components/year-nav";
import { HolidayCards, HolidayTable } from "./_components/holiday-table";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Feriados · InnovaBirthday",
};

/**
 * Renders the list of one year.
 *
 * @param props.searchParams - The URL parameters, as a promise (Next.js 16).
 */
export default async function HolidaysPage(props: PageProps<"/holidays">) {
  const params = await props.searchParams;
  const year = parseBirthdayYear(
    params.year,
    Number(todayInMexico().slice(0, 4)),
  );

  const holidays = await listHolidays({
    from: `${year}-01-01`,
    to: `${year}-12-31`,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Feriados</h1>
        <Link href="/holidays/new" className={buttonVariants()}>
          Agregar
        </Link>
      </div>

      <YearNav year={year} />

      {holidays.length === 0 ? (
        <p className="text-muted-foreground">No hay feriados en {year}.</p>
      ) : (
        <>
          <HolidayTable holidays={holidays} />
          <HolidayCards holidays={holidays} />
        </>
      )}
    </div>
  );
}
