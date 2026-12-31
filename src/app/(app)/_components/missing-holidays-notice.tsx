/**
 * Notice shown on Cumpleaños and Feriados when the official holidays of a year
 * are missing: "Faltan los feriados oficiales de 2028." with a link to that year.
 * Server component: it reads the loaded years itself.
 *
 * @see SPEC 12, "Notice"
 */
import Link from "next/link";

import { listOfficialYears } from "@/lib/db/holidays";
import { missingOfficialYear } from "@/lib/domain/official-holidays";

/**
 * Renders the notice when a year still needs its official holidays, or nothing.
 *
 * @param props.today - Today in Mexico, as `YYYY-MM-DD`.
 */
export async function MissingHolidaysNotice({ today }: { today: string }) {
  const currentYear = Number(today.slice(0, 4));
  // missingOfficialYear looks at the current year and, in December, the next one.
  const loaded = await listOfficialYears([currentYear, currentYear + 1]);
  const year = missingOfficialYear(today, loaded);
  if (year === null) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 p-4"
    >
      <p>Faltan los feriados oficiales de {year}.</p>
      <Link
        href={`/holidays?year=${year}`}
        className="text-sm font-medium underline underline-offset-4"
      >
        Ir a Feriados
      </Link>
    </div>
  );
}
