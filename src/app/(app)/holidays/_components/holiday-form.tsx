/**
 * Form of the Feriados pages. Adding (`/holidays/new`) asks for a date, an
 * optional end date, a name and a type. Editing (`/holidays/[date]/edit`) asks
 * for the date, the name and the type. Both use `onSubmit` with the form's
 * FormData, so the typed values survive a validation error.
 *
 * @see SPEC 12, "Add and edit"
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
import type { Holiday } from "@/lib/db/holidays";

import {
  createHolidays,
  type HolidayField,
  type HolidayFormResult,
  updateHoliday,
} from "../actions";

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Field errors shown under each field. */
type FieldErrors = Partial<Record<HolidayField, string>>;

/** Props of {@link HolidayForm}: a holiday to edit, or nothing to add. */
type Props = { holiday?: Holiday };

/**
 * Renders the form and sends it to the add or the edit Server Action.
 *
 * @param props.holiday - The holiday to edit; omitted when adding.
 */
export function HolidayForm({ holiday }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | undefined>();

  /**
   * Sends the form and, on success, shows the message and goes to the year of
   * the saved date. On failure, shows the errors next to their fields.
   *
   * @param event - The form submit event.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setFieldErrors({});
    setFormError(undefined);

    startTransition(async () => {
      const result: HolidayFormResult = holiday
        ? await updateHoliday(holiday.date, data)
        : await createHolidays(data);
      if (result.ok) {
        toast.success(result.message);
        router.push(`/holidays?year=${result.year}`);
        return;
      }
      setFieldErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    });
  }

  return (
    // noValidate: the browser's own checks would hide our Spanish messages.
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex max-w-md flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="date">Fecha</Label>
        <Input
          id="date"
          name="date"
          type="date"
          defaultValue={holiday?.date}
          aria-invalid={Boolean(fieldErrors.date)}
          aria-describedby={fieldErrors.date ? "date-error" : undefined}
        />
        <FieldError id="date-error" message={fieldErrors.date} />
      </div>

      {!holiday && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="to">Fecha final</Label>
          <Input
            id="to"
            name="to"
            type="date"
            aria-invalid={Boolean(fieldErrors.to)}
            aria-describedby={fieldErrors.to ? "to-error" : "to-hint"}
          />
          <p id="to-hint" className="text-sm text-muted-foreground">
            Opcional. Agrega cada día del rango, sin sábados, domingos ni días
            que ya son feriado.
          </p>
          <FieldError id="to-error" message={fieldErrors.to} />
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nombre</Label>
        <Input
          id="name"
          name="name"
          defaultValue={holiday?.name}
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? "name-error" : undefined}
        />
        <FieldError id="name-error" message={fieldErrors.name} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="kind">Tipo</Label>
        <select
          id="kind"
          name="kind"
          defaultValue={holiday?.kind ?? "company"}
          className={SELECT_CLASS}
          aria-invalid={Boolean(fieldErrors.kind)}
          aria-describedby={fieldErrors.kind ? "kind-error" : undefined}
        >
          <option value="company">De la empresa</option>
          <option value="official">Oficial</option>
        </select>
        <FieldError id="kind-error" message={fieldErrors.kind} />
      </div>

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" aria-hidden />}
          {holiday ? "Guardar" : "Agregar"}
        </Button>
        <Link href="/holidays" className={buttonVariants({ variant: "ghost" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}

/**
 * The message under a field, when it has one.
 *
 * @param props.id - The id that the field points to with `aria-describedby`.
 * @param props.message - The Spanish message, if any.
 */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  );
}
