/**
 * "Editar empresa cliente" at `/client-companies/[id]/edit`. An id that is not
 * a UUID or does not match a company shows the not-found page.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { getClientCompany } from "@/lib/db/client-companies";

import { ClientCompanyForm } from "../../_components/client-company-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Editar empresa cliente · InnovaBirthday",
};

/**
 * Loads the company and renders the form pre-filled with its name and notes.
 *
 * @param props.params - The route params, as a promise (Next.js 16); `id` is the company UUID.
 */
export default async function EditClientCompanyPage(
  props: PageProps<"/client-companies/[id]/edit">,
) {
  const { id } = await props.params;
  if (!z.uuid().safeParse(id).success) notFound();

  const company = await getClientCompany(id);
  if (!company) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Editar empresa cliente</h1>
      <ClientCompanyForm
        companyId={company.id}
        defaultName={company.name}
        defaultNotes={company.notes ?? ""}
      />
    </div>
  );
}
