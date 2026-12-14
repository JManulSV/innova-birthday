/**
 * "Editar cliente" at `/clients/[id]/edit`. An id that is not a UUID or does not
 * match a client shows the not-found page. A company that is no longer active is
 * not preselected: the user has to choose another one (see the form).
 *
 * @see SPEC 04, "Form state"
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { getClient, listSelectableCompanies } from "@/lib/db/clients";

import { ClientForm } from "../../_components/client-form";
import { PENDING_CLIENT_COMPANY } from "../../schema";
import type { ClientFormValues } from "../../actions";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Editar cliente · InnovaBirthday",
};

/**
 * Loads the client and renders the form pre-filled with its values.
 *
 * @param props.params - The route params, as a promise (Next.js 16); `id` is the client UUID.
 */
export default async function EditClientPage(
  props: PageProps<"/clients/[id]/edit">,
) {
  const { id } = await props.params;
  if (!z.uuid().safeParse(id).success) notFound();

  const [client, companies] = await Promise.all([
    getClient(id),
    listSelectableCompanies(),
  ]);
  if (!client) notFound();

  const internalActive = companies.internal.some(
    (company) => company.id === client.internal_company_id,
  );
  const clientCompanyActive =
    client.client_company_id === null ||
    companies.client.some((company) => company.id === client.client_company_id);

  const defaults: ClientFormValues = {
    fullName: client.full_name,
    birthDate: client.birth_date,
    gender: client.gender,
    internalCompanyId: internalActive ? client.internal_company_id : "",
    clientCompanyId: clientCompanyActive
      ? (client.client_company_id ?? "")
      : PENDING_CLIENT_COMPANY,
    email: client.email ?? "",
    phone: client.phone ?? "",
    notes: client.notes ?? "",
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Editar cliente</h1>
      <ClientForm
        clientId={client.id}
        defaults={defaults}
        companies={companies}
        inactiveInternalName={
          internalActive ? undefined : client.internal_company.name
        }
        inactiveClientName={
          clientCompanyActive || !client.client_company
            ? undefined
            : client.client_company.name
        }
      />
    </div>
  );
}
