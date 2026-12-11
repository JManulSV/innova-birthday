/**
 * Form for creating or editing a client company: "Nombre" and "Notas" fields
 * with "Guardar" and "Cancelar". Errors show next to their field, the typed
 * values are kept, and a success toast leads back to the list.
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

import {
  type ClientCompanyFormState,
  createClientCompany,
  updateClientCompany,
} from "../actions";

/** Props of the form: an existing company to edit, or none to create one. */
type Props = {
  companyId?: string;
  defaultName?: string;
  defaultNotes?: string;
};

/**
 * Renders the form and sends it to the create or update Server Action.
 *
 * @param props.companyId - Id of the company being edited; omitted when creating.
 * @param props.defaultName - Current name of the company being edited.
 * @param props.defaultNotes - Current notes of the company being edited (empty when none).
 */
export function ClientCompanyForm({
  companyId,
  defaultName = "",
  defaultNotes = "",
}: Props) {
  const router = useRouter();
  const action = companyId
    ? updateClientCompany.bind(null, companyId)
    : createClientCompany;
  const initialState: ClientCompanyFormState = {
    values: { name: defaultName, notes: defaultNotes },
  };
  const [state, formAction, isPending] = useActionState(action, initialState);

  useEffect(() => {
    if (!state.ok) return;
    toast.success("Empresa guardada.");
    router.push("/client-companies");
  }, [state, router]);

  const nameError = state.fieldErrors?.name;
  const notesError = state.fieldErrors?.notes;

  return (
    // noValidate: the browser's own checks would hide our Spanish messages.
    <form
      action={formAction}
      noValidate
      className="flex max-w-md flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nombre</Label>
        <Input
          id="name"
          name="name"
          required
          // `key` re-applies the kept values after React resets the form.
          key={`name-${state.values.name}`}
          defaultValue={state.values.name}
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? "name-error" : undefined}
        />
        {nameError && (
          <p id="name-error" className="text-sm text-destructive">
            {nameError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="notes">Notas</Label>
        <Textarea
          id="notes"
          name="notes"
          key={`notes-${state.values.notes}`}
          defaultValue={state.values.notes}
          aria-invalid={Boolean(notesError)}
          aria-describedby={notesError ? "notes-error" : undefined}
        />
        {notesError && (
          <p id="notes-error" className="text-sm text-destructive">
            {notesError}
          </p>
        )}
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
          href="/client-companies"
          className={buttonVariants({ variant: "outline" })}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
