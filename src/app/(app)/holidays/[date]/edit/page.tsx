/**
 * "Editar feriado" at `/holidays/[date]/edit`: the form with the holiday's
 * current date, name and type. A date that is not real, or that has no holiday,
 * shows the not-found page.
 *
 * @see SPEC 12, "Add and edit" and "Interface text"
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getHoliday } from "@/lib/db/holidays";
import { isRealCalendarDate } from "@/lib/domain/birth-date";

import { HolidayForm } from "../../_components/holiday-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Editar feriado · InnovaBirthday",
};

/**
 * Renders the edit form of one holiday.
 *
 * @param props.params - The route parameters, as a promise (Next.js 16).
 */
export default async function EditHolidayPage(
  props: PageProps<"/holidays/[date]/edit">,
) {
  const { date } = await props.params;
  if (!isRealCalendarDate(date)) notFound();

  const holiday = await getHoliday(date);
  if (!holiday) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Editar feriado</h1>
      <HolidayForm holiday={holiday} />
    </div>
  );
}
