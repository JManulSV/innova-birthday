/**
 * Form of the "Nueva plantilla" page: name, internal company, audience and
 * background, with "Guardar" and "Cancelar". The form is sent from `onSubmit`
 * with its FormData, not with the `action` prop: React resets a form after an
 * action, and a file input cannot be filled again from code. This way the typed
 * values and the chosen file survive a validation error and the replace dialog.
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
import {
  BACKGROUND_HEIGHT,
  BACKGROUND_WIDTH,
  MAX_BACKGROUND_BYTES,
} from "@/lib/domain/template-background";

import {
  createTemplate,
  type TemplateConflict,
  type TemplateFormResult,
} from "../actions";

import { ReplaceTemplateDialog } from "./replace-template-dialog";

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Field errors shown under each field. */
type FieldErrors = Partial<
  Record<"name" | "internalCompanyId" | "audience" | "background", string>
>;

/** A submit waiting for the user's answer to the replace dialog. */
type Pending = {
  data: FormData;
  companyName: string;
  audience: Audience;
};

/**
 * Checks the chosen file before sending it: size and type. The server repeats
 * these checks and also reads the dimensions.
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
 * Renders the template form and sends it to the create Server Action. A
 * conflict opens the replace dialog; confirming sends the same form again with
 * the id of the template to replace.
 *
 * @param props.companies - Active internal companies for the selector.
 */
export function TemplateForm({ companies }: { companies: CompanyOption[] }) {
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
      const result: TemplateFormResult = await createTemplate(data);
      if ("conflict" in result) {
        setPending({ data, companyName, audience });
        setConflict(result.conflict);
        return;
      }
      setPending(null);
      if (result.ok) {
        toast.success("Plantilla guardada.");
        router.push("/templates");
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
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? "name-error" : undefined}
        />
        <FieldError id="name-error" message={fieldErrors.name} />
      </div>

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

      <div className="flex flex-col gap-2">
        <Label htmlFor="background">Fondo</Label>
        <p id="background-help" className="text-sm text-muted-foreground">
          PNG o JPG de {BACKGROUND_WIDTH} × {BACKGROUND_HEIGHT} píxeles, máximo
          4 MB. Sin el nombre ni la fecha del cliente.
        </p>
        <Input
          id="background"
          name="background"
          type="file"
          accept="image/png,image/jpeg"
          aria-invalid={Boolean(fieldErrors.background)}
          aria-describedby={
            fieldErrors.background
              ? "background-help background-error"
              : "background-help"
          }
        />
        <FieldError id="background-error" message={fieldErrors.background} />
      </div>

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
