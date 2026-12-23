/**
 * "Editar plantilla" at `/templates/[id]/edit`: the form with the current name
 * and background. An id that is not a UUID, or that no template has, shows the
 * not-found page.
 *
 * @see SPEC 06, "Edit" and "Interface text"
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { getTemplate } from "@/lib/db/templates";

import { TemplateForm } from "../../_components/template-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Editar plantilla · InnovaBirthday",
};

/**
 * Renders the edit form of one template.
 *
 * @param props.params - The route parameters, as a promise (Next.js 16).
 */
export default async function EditTemplatePage(
  props: PageProps<"/templates/[id]/edit">,
) {
  const { id } = await props.params;
  const validId = z.uuid().safeParse(id);
  if (!validId.success) notFound();

  const template = await getTemplate(validId.data);
  if (!template) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Editar plantilla</h1>
      <TemplateForm
        template={{
          id: template.id,
          name: template.name,
          backgroundPath: template.background_path,
          companyName: template.internal_company.name,
          audience: template.audience,
        }}
      />
    </div>
  );
}
