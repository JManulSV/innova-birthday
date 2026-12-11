/**
 * Form for creating or renaming an internal company: one "Nombre" field with
 * "Guardar" and "Cancelar". Errors show next to the field, the typed name is
 * kept, and a success toast leads back to the list.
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

import {
  createInternalCompany,
  updateInternalCompany,
  type InternalCompanyFormState,
} from "../actions";

/** Props of the form: an existing company to rename, or none to create one. */
type Props = { companyId?: string; defaultName?: string };

/**
 * Renders the form and sends it to the create or update Server Action.
 *
 * @param props.companyId - Id of the company being edited; omitted when creating.
 * @param props.defaultName - Current name of the company being edited.
 */
export function InternalCompanyForm({ companyId, defaultName = "" }: Props) {
  const router = useRouter();
  const action = companyId
    ? updateInternalCompany.bind(null, companyId)
    : createInternalCompany;
  const initialState: InternalCompanyFormState = {
    values: { name: defaultName },
  };
  const [state, formAction, isPending] = useActionState(action, initialState);

  useEffect(() => {
    if (!state.ok) return;
    toast.success("Empresa guardada.");
    router.push("/internal-companies");
  }, [state, router]);

  const nameError = state.fieldErrors?.name;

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
          // `key` re-applies the kept name after React resets the form.
          key={state.values.name}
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
          href="/internal-companies"
          className={buttonVariants({ variant: "outline" })}
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
