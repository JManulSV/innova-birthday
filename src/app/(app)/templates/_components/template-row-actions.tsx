/**
 * Row actions menu of the templates list: "Textos", "Editar", "Desactivar" (with a
 * confirmation) or "Reactivar" (which may open the replace dialog), and
 * "Eliminar" (with a confirmation that names the template). Results show as
 * toasts; the list refreshes from the action's revalidation.
 *
 * @see SPEC 06, "Interface text" (deactivate, delete, toasts)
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
import type { TemplateRow } from "@/lib/db/templates";
import { audienceLabel } from "@/lib/domain/template-audience";

import {
  deactivateTemplate,
  deleteTemplate,
  reactivateTemplate,
  type TemplateConflict,
} from "../actions";

import { ReplaceTemplateDialog } from "./replace-template-dialog";

/** Props of {@link TemplateRowActions}. */
type Props = { template: TemplateRow };

/**
 * The "Acciones" menu of one template, with its dialogs.
 *
 * @param props.template - The template the row stands for.
 */
export function TemplateRowActions({ template }: Props) {
  const router = useRouter();
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [conflict, setConflict] = useState<TemplateConflict | null>(null);
  const [isPending, startTransition] = useTransition();

  /** Deactivates after the dialog is confirmed. */
  function deactivate() {
    setDeactivateOpen(false);
    startTransition(async () => {
      const result = await deactivateTemplate(template.id);
      if (result.ok) toast.success("Plantilla desactivada.");
      else toast.error(result.error);
    });
  }

  /**
   * Reactivates the template. With `replaceId`, it confirms the replacement of
   * that exact template; a new conflict reopens the dialog with its name.
   *
   * @param replaceId - The active template the user confirmed to replace.
   */
  function reactivate(replaceId?: string) {
    startTransition(async () => {
      const result = await reactivateTemplate(template.id, replaceId);
      if (!result.ok && "conflict" in result) {
        setConflict(result.conflict);
        return;
      }
      setConflict(null);
      if (result.ok) toast.success("Plantilla reactivada.");
      else toast.error(result.error);
    });
  }

  /** Deletes the template after its dialog is confirmed. */
  function remove() {
    setDeleteOpen(false);
    startTransition(async () => {
      const result = await deleteTemplate(template.id);
      if (result.ok) toast.success("Plantilla eliminada.");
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
              aria-label={`Acciones de ${template.name}`}
            />
          }
        >
          <MoreHorizontalIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => router.push(`/templates/${template.id}/texts`)}
          >
            Textos
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => router.push(`/templates/${template.id}/edit`)}
          >
            Editar
          </DropdownMenuItem>
          {template.active ? (
            <DropdownMenuItem onClick={() => setDeactivateOpen(true)}>
              Desactivar
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem disabled={isPending} onClick={() => reactivate()}>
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

      <ReplaceTemplateDialog
        conflict={conflict}
        companyName={template.internal_company.name}
        audienceLabel={audienceLabel(template.audience)}
        onCancel={() => setConflict(null)}
        onConfirm={() => {
          if (conflict) reactivate(conflict.id);
        }}
      />

      <AlertDialog open={deactivateOpen} onOpenChange={setDeactivateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar «{template.name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              La empresa se quedará sin plantilla activa para esta audiencia.
              Puedes reactivarla después.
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

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{template.name}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará permanentemente junto con su fondo. Esta acción no se
              puede deshacer.
              {template.active &&
                " Esta plantilla está activa. Si solo quieres dejar de usarla, usa Desactivar."}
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
