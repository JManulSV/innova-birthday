/**
 * "Nuevo feriado" at `/holidays/new`: the form to add one holiday or a range.
 *
 * @see SPEC 12, "Add and edit" and "Interface text"
 */
import type { Metadata } from "next";

import { HolidayForm } from "../_components/holiday-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Nuevo feriado · InnovaBirthday",
};

/** Renders the form that adds a holiday. */
export default function NewHolidayPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Nuevo feriado</h1>
      <HolidayForm />
    </div>
  );
}
