/**
 * Row actions menu of the clients list: "Editar", "Desactivar" (with a
 * confirmation dialog that names the client) or "Reactivar" (no dialog), and
 * "Eliminar" (permanent, with its own confirmation dialog). Results show as toasts.
 *
 * @see SPEC 04, "On the list" and "Interface text"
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

import { deactivateClient, deleteClient, reactivateClient } from "../actions";

/** The client a row stands for. */
type Props = { id: string; name: string; active: boolean };

/**
 * Renders the "Acciones" menu of one row and its deactivate and delete dialogs.
 *
 * @param props.id - UUID of the client.
 * @param props.name - Full name of the client, shown in the dialog and the label.
 * @param props.active - Whether the client is active (decides the second action and the delete warning).
 */
export function ClientRowActions({ id, name, active }: Props) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  /** Deactivates after the dialog is confirmed. */
  function deactivate() {
    setConfirmOpen(false);
    startTransition(async () => {
      const result = await deactivateClient(id);
      if (result.ok) toast.success("Cliente desactivado.");
      else toast.error(result.error);
    });
  }

  /** Deletes permanently after the dialog is confirmed. */
  function remove() {
    setDeleteOpen(false);
    startTransition(async () => {
      const result = await deleteClient(id);
      if (result.ok) toast.success("Cliente eliminado.");
      else toast.error(result.error);
    });
  }

  /** Reactivates straight away, without a dialog. */
  function reactivate() {
    startTransition(async () => {
      const result = await reactivateClient(id);
      if (result.ok) toast.success("Cliente reactivado.");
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
          {active && (
            <DropdownMenuItem
              onClick={() => router.push(`/clients/${id}/greeting`)}
            >
              Ver felicitación
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => router.push(`/clients/${id}/edit`)}>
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

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente. También se eliminará su historial de
              envíos. Esta acción no se puede deshacer.
            </AlertDialogDescription>
            {active && (
              <p className="text-sm text-muted-foreground">
                Este cliente está activo. Si solo quieres ocultarlo, usa
                Desactivar.
              </p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar «{name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Dejará de aparecer en la lista de activos. Puedes reactivarlo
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
