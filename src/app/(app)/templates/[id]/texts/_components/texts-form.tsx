/**
 * The form of the Textos page: the fields of the name and of the birthday,
 * next to the live preview. Validates with the same schema as the server;
 * "Guardar" saves and returns to the list, "Cancelar" leaves without saving.
 *
 * @see SPEC 07, "Textos page"
 */
"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  configFromDraft,
  draftFromConfig,
  fieldKey,
  type TextDraft,
  type TextGroup,
  type TextsDraft,
} from "@/lib/domain/texts-draft";
import {
  templateConfigSchema,
  type TemplateConfig,
} from "@/lib/domain/template-config";

import { saveTemplateTexts } from "../actions";

import { GreetingPreview } from "./greeting-preview";
import { TextFields } from "./text-fields";

/** Props of {@link TextsForm}. */
type Props = {
  templateId: string;
  /** The saved settings, or the default values for a template without texts. */
  initial: TemplateConfig;
};

/**
 * Collects the first message of each invalid field from the schema.
 *
 * @param issues - The issues of a failed parse.
 * @returns The message per field, keyed `group.field`.
 */
function errorsOf(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = fieldKey(issue.path);
    if (!(key in errors)) errors[key] = issue.message;
  }
  return errors;
}

/**
 * Renders the Textos form and its preview.
 *
 * @param props - The template id and the settings it starts from.
 */
export function TextsForm({ templateId, initial }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<TextsDraft>(() =>
    draftFromConfig(initial),
  );
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const parsed = templateConfigSchema.safeParse(configFromDraft(draft));
  const clientErrors = parsed.success ? {} : errorsOf(parsed.error.issues);
  const errors = { ...clientErrors, ...serverErrors };

  /** Applies a change to one text and drops the server's errors, which are now out of date. */
  function change(group: TextGroup, patch: Partial<TextDraft>) {
    setDraft((previous) => ({
      ...previous,
      [group]: { ...previous[group], ...patch },
    }));
    setServerErrors({});
  }

  /** Saves the valid values, or shows the errors and stays on the page. */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parsed.success) return;

    const data = parsed.data;
    startTransition(async () => {
      const result = await saveTemplateTexts(templateId, data);
      if (result.ok) {
        toast.success("Textos guardados.");
        router.push("/templates");
        return;
      }
      setServerErrors(result.fieldErrors ?? {});
      if (result.error) toast.error(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 md:grid-cols-2">
      <GreetingPreview
        templateId={templateId}
        config={parsed.success ? parsed.data : null}
      />

      <div className="flex flex-col gap-6">
        <TextFields
          group="name"
          draft={draft.name}
          errors={errors}
          onChange={(patch) => change("name", patch)}
        />
        <TextFields
          group="birthday"
          draft={draft.birthday}
          errors={errors}
          onChange={(patch) => change("birthday", patch)}
        />

        <div className="flex gap-2">
          <Button type="submit" disabled={isPending || !parsed.success}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Guardar
          </Button>
          <Link
            href="/templates"
            className={buttonVariants({ variant: "outline" })}
          >
            Cancelar
          </Link>
        </div>
      </div>
    </form>
  );
}
