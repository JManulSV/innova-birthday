/**
 * Ajustes form: one field with the recipient email and "Guardar". Errors show
 * next to the field, the typed email is kept, and a success toast confirms the save.
 */
"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { saveSettings, type SettingsFormState } from "../actions";

/** Props of the form: the email saved so far, or "" when there is none. */
type Props = { defaultEmail: string };

/**
 * Renders the form and sends it to the `saveSettings` Server Action.
 *
 * @param props.defaultEmail - The recipient email currently saved.
 */
export function SettingsForm({ defaultEmail }: Props) {
  const initialState: SettingsFormState = {
    values: { notifyEmail: defaultEmail },
  };
  const [state, formAction, isPending] = useActionState(
    saveSettings,
    initialState,
  );

  useEffect(() => {
    if (state.ok) toast.success("Ajustes guardados.");
  }, [state]);

  const emailError = state.fieldErrors?.notifyEmail;

  return (
    // noValidate: the browser's own checks would hide our Spanish messages.
    <form
      action={formAction}
      noValidate
      className="flex max-w-md flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="notifyEmail">Correo del destinatario</Label>
        <Input
          id="notifyEmail"
          name="notifyEmail"
          type="email"
          autoComplete="email"
          // `key` re-applies the kept email after React resets the form.
          key={state.values.notifyEmail}
          defaultValue={state.values.notifyEmail}
          aria-invalid={Boolean(emailError)}
          aria-describedby={
            emailError
              ? "notifyEmail-help notifyEmail-error"
              : "notifyEmail-help"
          }
        />
        <p id="notifyEmail-help" className="text-sm text-muted-foreground">
          Aquí llegan las felicitaciones para reenviarlas. Mientras no haya un
          dominio propio, debe ser el correo con el que se creó la cuenta de
          Resend.
        </p>
        {emailError && (
          <p id="notifyEmail-error" className="text-sm text-destructive">
            {emailError}
          </p>
        )}
      </div>

      <div>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" aria-hidden />}
          Guardar
        </Button>
      </div>
    </form>
  );
}
