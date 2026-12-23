/**
 * Form of the template pages. Creating (`/templates/new`) asks for name,
 * internal company, audience and background. Editing (`/templates/[id]/edit`)
 * asks for the name and an optional new background; company and audience are
 * shown but cannot change. Both use `onSubmit` with the form's FormData, not
 * the `action` prop: React resets a form after an action, and a file input
 * cannot be filled again from code. This way the typed values and the chosen
 * file survive a validation error and the replace dialog.
 *
 * @see SPEC 06, "Form behavior"
 */
"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CompanyOption } from "@/lib/db/clients";
import {
  AUDIENCES,
  audienceLabel,
  type Audience,
} from "@/lib/domain/template-audience";
import { MAX_BACKGROUND_BYTES } from "@/lib/domain/template-background";

import {
  createTemplate,
  type TemplateConflict,
  type TemplateFormResult,
  updateTemplate,
} from "../actions";

import { BackgroundField } from "./background-field";
import { ReplaceTemplateDialog } from "./replace-template-dialog";

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Field errors shown under each field. */
type FieldErrors = Partial<
  Record<"name" | "internalCompanyId" | "audience" | "background", string>
>;

/** A create submit waiting for the user's answer to the replace dialog. */
type Pending = {
  data: FormData;
  companyName: string;
  audience: Audience;
};

/** The template being edited, as the edit page reads it. */
export type EditingTemplate = {
  id: string;
  name: string;
  backgroundPath: string;
  companyName: string;
  audience: Audience;
};

/** Props of {@link TemplateForm}: companies to create with, or a template to edit. */
type Props = {
  companies?: CompanyOption[];
  template?: EditingTemplate;
};

/**
 * Checks the chosen file before sending it: size and type. The server repeats
 * these checks and also reads the dimensions. An empty file input is not an error here.
 *
 * @param file - The `background` entry of the form data.
 * @returns The Spanish message, or `undefined` when the file looks valid or none was chosen.
 */
function clientFileError(file: FormDataEntryValue | null): string | undefined {
  if (!(file instanceof File) || file.size === 0) return undefined;
  if (file.size > MAX_BACKGROUND_BYTES)
    return "El fondo no puede pesar más de 4 MB.";
  if (file.type !== "image/png" && file.type !== "image/jpeg")
    return "El fondo debe ser una imagen PNG o JPG.";
  return undefined;
}

/**
 * Renders the form and sends it to the create or the update Server Action. In
 * create mode a conflict opens the replace dialog; confirming sends the same
 * form again with the id of the template to replace.
 *
 * @param props.companies - Active internal companies for the selector (create mode).
 * @param props.template - The template to edit; omitted when creating.
 */
export function TemplateForm({ companies = [], template }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | undefined>();
  const [conflict, setConflict] = useState<TemplateConflict | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  /**
   * Sends the form data and shows the result: success, a conflict, or errors.
   *
   * @param data - The form data, with `replaceId` when it confirms a replacement.
   * @param companyName - Name of the chosen company, for the replace dialog.
   * @param audience - The chosen audience, for the replace dialog.
   */
  function send(data: FormData, companyName: string, audience: Audience) {
    startTransition(async () => {
      const result: TemplateFormResult = template
        ? await updateTemplate(template.id, data)
        : await createTemplate(data);
      if ("conflict" in result) {
        setPending({ data, companyName, audience });
        setConflict(result.conflict);
        return;
      }
      setPending(null);
      if (result.ok) {
        toast.success("Plantilla guardada.");
        // A new background has no texts yet for the greeting: go to them.
        router.push(
          result.backgroundChanged
            ? `/templates/${result.id}/texts`
            : "/templates",
        );
        return;
      }
      setFieldErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    });
  }

  /**
   * Validates the file on the client, then sends the form.
   *
   * @param event - The form submit event.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const backgroundError = clientFileError(data.get("background"));
    if (backgroundError) {
      setFieldErrors({ background: backgroundError });
      return;
    }
    setFieldErrors({});
    setFormError(undefined);

    if (template) {
      send(data, template.companyName, template.audience);
      return;
    }
    const companyId = String(data.get("internalCompanyId") ?? "");
    const audience = String(data.get("audience") ?? "") as Audience;
    const companyName =
      companies.find((company) => company.id === companyId)?.name ?? "";
    send(data, companyName, audience);
  }

  /** Sends the same form again, replacing the template the user confirmed. */
  function confirmReplace() {
    if (!pending || !conflict) return;
    pending.data.set("replaceId", conflict.id);
    setConflict(null);
    send(pending.data, pending.companyName, pending.audience);
  }

  /** Closes the dialog and keeps the form as the user left it. */
  function cancelReplace() {
    setConflict(null);
    setPending(null);
  }

  return (
    // noValidate: the browser's own checks would hide our Spanish messages.
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex max-w-md flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nombre</Label>
        <Input
          id="name"
          name="name"
          defaultValue={template?.name}
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? "name-error" : undefined}
        />
        <FieldError id="name-error" message={fieldErrors.name} />
      </div>

      {template ? (
        <ReadOnlyFields
          companyName={template.companyName}
          audience={template.audience}
        />
      ) : (
        <SelectFields companies={companies} fieldErrors={fieldErrors} />
      )}

      <BackgroundField
        current={
          template && {
            backgroundPath: template.backgroundPath,
            name: template.name,
          }
        }
        error={fieldErrors.background}
      />

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" aria-hidden />}
          Guardar
        </Button>
        <Link
          href="/templates"
          className={buttonVariants({ variant: "ghost" })}
        >
          Cancelar
        </Link>
      </div>

      <ReplaceTemplateDialog
        conflict={conflict}
        companyName={pending?.companyName ?? ""}
        audienceLabel={pending ? audienceLabel(pending.audience) : ""}
        onCancel={cancelReplace}
        onConfirm={confirmReplace}
      />
    </form>
  );
}

/**
 * The company and audience selectors of the create form.
 *
 * @param props.companies - Active internal companies to choose from.
 * @param props.fieldErrors - Errors of the form, to show under each selector.
 */
function SelectFields({
  companies,
  fieldErrors,
}: {
  companies: CompanyOption[];
  fieldErrors: FieldErrors;
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="internal-company">Empresa interna</Label>
        <select
          id="internal-company"
          name="internalCompanyId"
          defaultValue=""
          className={SELECT_CLASS}
          aria-invalid={Boolean(fieldErrors.internalCompanyId)}
        >
          <option value="">Selecciona una empresa</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
        <FieldError message={fieldErrors.internalCompanyId} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="audience">Audiencia</Label>
        <select
          id="audience"
          name="audience"
          defaultValue=""
          className={SELECT_CLASS}
          aria-invalid={Boolean(fieldErrors.audience)}
        >
          <option value="">Selecciona una audiencia</option>
          {AUDIENCES.map((value) => (
            <option key={value} value={value}>
              {audienceLabel(value)}
            </option>
          ))}
        </select>
        <FieldError message={fieldErrors.audience} />
      </div>
    </>
  );
}

/**
 * Company and audience of a template being edited. They are shown only: they
 * are not sent and cannot change (SPEC 06).
 *
 * @param props.companyName - Name of the internal company.
 * @param props.audience - The audience of the template.
 */
function ReadOnlyFields({
  companyName,
  audience,
}: {
  companyName: string;
  audience: Audience;
}) {
  return (
    <dl className="grid gap-2 text-sm">
      <div className="flex gap-2">
        <dt className="font-medium">Empresa interna:</dt>
        <dd>{companyName}</dd>
      </div>
      <div className="flex gap-2">
        <dt className="font-medium">Audiencia:</dt>
        <dd>{audienceLabel(audience)}</dd>
      </div>
    </dl>
  );
}

/**
 * A field error message, or nothing when the field is valid.
 *
 * @param props.id - Id of the message, for `aria-describedby`.
 * @param props.message - The Spanish message, if any.
 */
function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}
