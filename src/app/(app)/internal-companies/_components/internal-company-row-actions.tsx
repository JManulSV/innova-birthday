/**
 * Row actions menu of the internal companies list: "Editar", plus
 * "Desactivar" (with a confirmation dialog that names the company) or
 * "Reactivar" (no dialog), and "Eliminar" (permanent, with its clients; see
 * SPEC 05). Results show as toasts.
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
import { DeleteCompanyDialog } from "@/app/(app)/_components/delete-company-dialog";

import {
  countInternalCompanyContents,
  deactivateInternalCompany,
  deleteInternalCompany,
  reactivateInternalCompany,
} from "../actions";

/** The company a row stands for. */
type Props = { id: string; name: string; active: boolean };

/**
 * Renders the "Acciones" menu of one row and its deactivate and delete dialogs.
 *
 * @param props.id - UUID of the company.
 * @param props.name - Name of the company, shown in the dialog and the label.
 * @param props.active - Whether the company is active (decides the second action).
 */
export function InternalCompanyRowActions({ id, name, active }: Props) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  /** Deactivates after the dialog is confirmed. */
  function deactivate() {
    setConfirmOpen(false);
    startTransition(async () => {
      const result = await deactivateInternalCompany(id);
      if (result.ok) toast.success("Empresa desactivada.");
      else toast.error(result.error);
    });
  }

  /** Reactivates straight away, without a dialog. */
  function reactivate() {
    startTransition(async () => {
      const result = await reactivateInternalCompany(id);
      if (result.ok) toast.success("Empresa reactivada.");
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
              aria-label={`Acciones de ${name}`}
            />
          }
        >
          <MoreHorizontalIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => router.push(`/internal-companies/${id}/edit`)}
          >
            Editar
          </DropdownMenuItem>
          {active ? (
            <DropdownMenuItem onClick={() => setConfirmOpen(true)}>
              Desactivar
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem disabled={isPending} onClick={reactivate}>
              Reactivar
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleteOpen(true)}
          >
            Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DeleteCompanyDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        name={name}
        active={active}
        countContents={() => countInternalCompanyContents(id)}
        deleteCompany={(confirmName) => deleteInternalCompany(id, confirmName)}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar «{name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Dejará de aparecer en la lista de activas. Puedes reactivarla
              después.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={deactivate}>
              Desactivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
