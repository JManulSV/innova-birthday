/**
 * "Textos de «Name»" at `/templates/[id]/texts`: the form that sets how the
 * template writes the client's name and birthday, with a live preview. A
 * template without saved texts starts from the default values and says so. An
 * id that is not a UUID, or that no template has, shows the not-found page.
 *
 * @see SPEC 07, "Textos page"
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { getTemplate } from "@/lib/db/templates";
import {
  DEFAULT_TEMPLATE_CONFIG,
  parseTemplateConfig,
} from "@/lib/domain/template-config";

import { TextsForm } from "./_components/texts-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Textos de plantilla · InnovaBirthday",
};

/**
 * Renders the Textos form of one template.
 *
 * @param props.params - The route parameters, as a promise (Next.js 16).
 */
export default async function TemplateTextsPage(
  props: PageProps<"/templates/[id]/texts">,
) {
  const { id } = await props.params;
  const validId = z.uuid().safeParse(id);
  if (!validId.success) notFound();

  const template = await getTemplate(validId.data);
  if (!template) notFound();

  const saved = parseTemplateConfig(template.config);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Textos de «{template.name}»</h1>
      {saved === null && (
        <p className="text-sm text-muted-foreground">
          Esta plantilla no genera felicitaciones hasta que guardes sus textos.
        </p>
      )}
      <TextsForm
        templateId={template.id}
        initial={saved ?? DEFAULT_TEMPLATE_CONFIG}
      />
    </div>
  );
}
