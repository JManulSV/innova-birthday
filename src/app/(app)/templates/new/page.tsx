/**
 * "Nueva plantilla" at `/templates/new`: the form with the active internal
 * companies to choose from.
 *
 * @see SPEC 06, "On the list" and "Interface text"
 */
import type { Metadata } from "next";

import { listSelectableCompanies } from "@/lib/db/clients";

import { TemplateForm } from "../_components/template-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Nueva plantilla · InnovaBirthday",
};

/** Renders the create form with the active internal companies. */
export default async function NewTemplatePage() {
  const { internal } = await listSelectableCompanies();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Nueva plantilla</h1>
      <TemplateForm companies={internal} />
    </div>
  );
}
