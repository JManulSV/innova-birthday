/**
 * "Nueva empresa interna" at `/internal-companies/new`: the form with an empty name.
 */
import type { Metadata } from "next";

import { InternalCompanyForm } from "../_components/internal-company-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Nueva empresa interna · InnovaBirthday",
};

/** Renders the create form. */
export default function NewInternalCompanyPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Nueva empresa interna</h1>
      <InternalCompanyForm />
    </div>
  );
}
