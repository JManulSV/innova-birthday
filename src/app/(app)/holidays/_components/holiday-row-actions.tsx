/**
 * Row actions menu of Feriados: "Editar" (opens the edit form) and "Eliminar"
 * (after a confirmation that names the holiday and its date). Both kinds of
 * holiday have the same actions.
 *
 * @see SPEC 12, "Screen"
 */
"use client";

import { MoreHorizontalIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Holiday } from "@/lib/db/holidays";
import { dayHeading } from "@/lib/domain/birthday-labels";

import { deleteHoliday } from "../actions";

/** Props of {@link HolidayRowActions}. */
type Props = { holiday: Holiday };

/**
 * The "Acciones" menu of one holiday, with its confirmation dialog.
 *
 * @param props.holiday - The holiday the row stands for.
 */
export function HolidayRowActions({ holiday }: Props) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  /** Deletes the holiday after its dialog is confirmed. */
  function remove() {
    setDeleteOpen(false);
    startTransition(async () => {
      const result = await deleteHoliday(holiday.date);
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={isPending}
              aria-label={`Acciones de ${holiday.name}`}
            />
          }
        >
          <MoreHorizontalIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => router.push(`/holidays/${holiday.date}/edit`)}
          >
            Editar
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
          >
            Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{holiday.name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              {`${dayHeading(holiday.date)} de ${holiday.date.slice(0, 4)} dejará de ser feriado. Esta acción no se puede deshacer.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
