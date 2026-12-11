/**
 * "Nueva empresa cliente" at `/client-companies/new`: the form with empty fields.
 */
import type { Metadata } from "next";

import { ClientCompanyForm } from "../_components/client-company-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Nueva empresa cliente · InnovaBirthday",
};

/** Renders the create form. */
export default function NewClientCompanyPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Nueva empresa cliente</h1>
      <ClientCompanyForm />
    </div>
  );
}
