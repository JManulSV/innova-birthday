/**
 * "Nuevo cliente" at `/clients/new`: the form with empty values and the active
 * companies to choose from.
 *
 * @see SPEC 04, "Form state"
 */
import type { Metadata } from "next";

import { listSelectableCompanies } from "@/lib/db/clients";

import { ClientForm } from "../_components/client-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Nuevo cliente · InnovaBirthday",
};

/** Renders the create form. */
export default async function NewClientPage() {
  const companies = await listSelectableCompanies();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Nuevo cliente</h1>
      <ClientForm companies={companies} />
    </div>
  );
}
