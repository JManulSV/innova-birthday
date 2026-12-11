/**
 * "Editar empresa interna" at `/internal-companies/[id]/edit`. An id that is not
 * a UUID or does not match a company shows the not-found page.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { getInternalCompany } from "@/lib/db/internal-companies";

import { InternalCompanyForm } from "../../_components/internal-company-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Editar empresa interna · InnovaBirthday",
};

/**
 * Loads the company and renders the rename form pre-filled with its name.
 *
 * @param props.params - The route params, as a promise (Next.js 16); `id` is the company UUID.
 */
export default async function EditInternalCompanyPage(
  props: PageProps<"/internal-companies/[id]/edit">,
) {
  const { id } = await props.params;
  if (!z.uuid().safeParse(id).success) notFound();

  const company = await getInternalCompany(id);
  if (!company) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Editar empresa interna</h1>
      <InternalCompanyForm companyId={company.id} defaultName={company.name} />
    </div>
  );
}
