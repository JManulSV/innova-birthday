/**
 * Form for creating or editing a client. Errors show next to their field, the
 * typed values are kept, and a success toast leads back to the list. Only
 * active companies are offered. A company that is no longer active is never
 * preselected, so saving cannot change it silently.
 *
 * @see SPEC 04, "Form state" and "Interface text"
 */
"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CompanyOption } from "@/lib/db/clients";

import {
  type ClientFormState,
  type ClientFormValues,
  createClient,
  updateClient,
} from "../actions";
import { PENDING_CLIENT_COMPANY } from "../schema";

/** Values of an empty "Nuevo cliente" form. */
const EMPTY_VALUES: ClientFormValues = {
  fullName: "",
  birthDate: "",
  gender: "unspecified",
  internalCompanyId: "",
  clientCompanyId: "",
  email: "",
  phone: "",
  notes: "",
};

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-destructive";

/** Props of the form: an existing client to edit, or none to create one. */
type Props = {
  clientId?: string;
  defaults?: ClientFormValues;
  companies: { internal: CompanyOption[]; client: CompanyOption[] };
  /** Name of the internal company when it is no longer active; shown as a hint. */
  inactiveInternalName?: string;
  /** Name of the client company when it is no longer active; shown as a hint. */
  inactiveClientName?: string;
};

/**
 * Renders the form and sends it to the create or update Server Action.
 *
 * @param props.clientId - Id of the client being edited; omitted when creating.
 * @param props.defaults - Values to show at first (the saved client, or empty).
 * @param props.companies - Active internal and client companies to choose from.
 * @param props.inactiveInternalName - Name of an inactive internal company of the client.
 * @param props.inactiveClientName - Name of an inactive client company of the client.
 */
export function ClientForm({
  clientId,
  defaults = EMPTY_VALUES,
  companies,
  inactiveInternalName,
  inactiveClientName,
}: Props) {
  const router = useRouter();
  const action = clientId ? updateClient.bind(null, clientId) : createClient;
  const initialState: ClientFormState = { values: defaults };
  const [state, formAction, isPending] = useActionState(action, initialState);

  useEffect(() => {
    if (!state.ok) return;
    toast.success("Cliente guardado.");
    router.push("/clients");
  }, [state, router]);

  const errors = state.fieldErrors ?? {};
  const values = state.values;

  return (
    // noValidate: the browser's own checks would hide our Spanish messages.
    <form
      action={formAction}
      noValidate
      className="flex max-w-md flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="fullName">Nombre completo</Label>
        <Input
          id="fullName"
          name="fullName"
          key={`fullName-${values.fullName}`}
          defaultValue={values.fullName}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? "fullName-error" : undefined}
        />
        <FieldError id="fullName-error" message={errors.fullName} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="birthDate">Fecha de nacimiento</Label>
        <Input
          id="birthDate"
          name="birthDate"
          type="date"
          key={`birthDate-${values.birthDate}`}
          defaultValue={values.birthDate}
          aria-invalid={Boolean(errors.birthDate)}
          aria-describedby={errors.birthDate ? "birthDate-error" : undefined}
        />
        <FieldError id="birthDate-error" message={errors.birthDate} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="gender">Sexo</Label>
        <select
          id="gender"
          name="gender"
          key={`gender-${values.gender}`}
          defaultValue={values.gender}
          className={SELECT_CLASS}
        >
          <option value="female">Femenino</option>
          <option value="male">Masculino</option>
          <option value="unspecified">Sin especificar</option>
        </select>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="internalCompanyId">Empresa interna</Label>
        <select
          id="internalCompanyId"
          name="internalCompanyId"
          key={`internalCompanyId-${values.internalCompanyId}`}
          defaultValue={values.internalCompanyId}
          aria-invalid={Boolean(errors.internalCompanyId)}
          aria-describedby={
            errors.internalCompanyId ? "internalCompanyId-error" : undefined
          }
          className={SELECT_CLASS}
        >
          <option value="">Elige una empresa</option>
          {companies.internal.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
        {inactiveInternalName && (
          <p className="text-sm text-muted-foreground">
            Su empresa «{inactiveInternalName}» está inactiva; elige otra.
          </p>
        )}
        <FieldError
          id="internalCompanyId-error"
          message={errors.internalCompanyId}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="clientCompanyId">Empresa cliente</Label>
        <select
          id="clientCompanyId"
          name="clientCompanyId"
          key={`clientCompanyId-${values.clientCompanyId}`}
          defaultValue={values.clientCompanyId}
          aria-invalid={Boolean(errors.clientCompanyId)}
          aria-describedby={
            errors.clientCompanyId ? "clientCompanyId-error" : undefined
          }
          className={SELECT_CLASS}
        >
          {values.clientCompanyId === PENDING_CLIENT_COMPANY && (
            <option value={PENDING_CLIENT_COMPANY}>Elige una empresa</option>
          )}
          <option value="">Ninguna</option>
          {companies.client.map((company) => (
            <option key={company.id} value={company.id}>
              {company.name}
            </option>
          ))}
        </select>
        {inactiveClientName && (
          <p className="text-sm text-muted-foreground">
            Su empresa «{inactiveClientName}» está inactiva; elige otra o
            «Ninguna».
          </p>
        )}
        <FieldError
          id="clientCompanyId-error"
          message={errors.clientCompanyId}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Correo electrónico</Label>
        <Input
          id="email"
          name="email"
          type="email"
          key={`email-${values.email}`}
          defaultValue={values.email}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
        />
        <FieldError id="email-error" message={errors.email} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">Teléfono</Label>
        <Input
          id="phone"
          name="phone"
          type="tel"
          key={`phone-${values.phone}`}
          defaultValue={values.phone}
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? "phone-error" : undefined}
        />
        <FieldError id="phone-error" message={errors.phone} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="notes">Notas</Label>
        <Textarea
          id="notes"
          name="notes"
          key={`notes-${values.notes}`}
          defaultValue={values.notes}
          aria-invalid={Boolean(errors.notes)}
          aria-describedby={errors.notes ? "notes-error" : undefined}
        />
        <FieldError id="notes-error" message={errors.notes} />
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" aria-hidden />}
          Guardar
        </Button>
        <Link
          href="/clients"
          className={buttonVariants({ variant: "outline" })}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}

/**
 * The message under a field, or nothing when the field has no error.
 *
 * @param props.id - Id used by `aria-describedby` on the field.
 * @param props.message - The Spanish message, if the field failed.
 */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}
