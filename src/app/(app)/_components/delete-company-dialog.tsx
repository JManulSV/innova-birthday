/**
 * Permanent delete dialog for a company, shared by the internal and client
 * company lists (SPEC 05). It counts the company's clients when it opens. With
 * none, it is a simple confirmation; with some, it says how many will be
 * deleted and requires the exact company name before Eliminar is enabled.
 *
 * @see SPEC 05, "Dialog behavior" and "Interface text"
 */
"use client";

import {
  useEffect,
  useEffectEvent,
  useId,
  useState,
  useTransition,
} from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";
import {
  companyDeletedMessage,
  deletionWarning,
  isConfirmationMatch,
  needsTypedConfirmation,
} from "@/lib/domain/company-deletion";

/** Toast when the clients of the company cannot be counted (SPEC 05). */
const COUNT_ERROR_MESSAGE =
  "No se pudieron contar los clientes. Vuelve a intentarlo.";

/** Props of {@link DeleteCompanyDialog}. */
type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Company name: shown in the title, and typed to confirm when it has clients. */
  name: string;
  /** Whether the company is active; adds the line that suggests deactivating it. */
  active: boolean;
  /** Counts the company's clients, active and inactive. */
  countClients: () => Promise<ActionResult<number>>;
  /** Deletes the company; `confirmName` is what the user typed. */
  deleteCompany: (confirmName: string) => Promise<ActionResult<number>>;
};

/**
 * Text under the title: the loading state, the warning with the client count,
 * or the plain confirmation for a company with no clients.
 *
 * @param clientCount - Clients counted so far, or `null` while counting.
 * @returns The Spanish text to show.
 */
function describeDeletion(clientCount: number | null): string {
  if (clientCount === null) return "Contando clientes…";
  if (needsTypedConfirmation(clientCount)) return deletionWarning(clientCount);
  return "Se eliminará permanentemente. Esta acción no se puede deshacer.";
}

/**
 * Confirmation dialog that deletes a company permanently, with its clients.
 *
 * @param props - See {@link Props}.
 */
export function DeleteCompanyDialog({
  open,
  onOpenChange,
  name,
  active,
  countClients,
  deleteCompany,
}: Props) {
  const [clientCount, setClientCount] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [isPending, startTransition] = useTransition();
  const inputId = useId();

  /** Reads the latest count action without making it an effect dependency. */
  const fetchCount = useEffectEvent(() => countClients().catch(() => null));

  /** Toasts and closes when the count fails. */
  const closeOnCountFailure = useEffectEvent(() => {
    toast.error(COUNT_ERROR_MESSAGE);
    onOpenChange(false);
  });

  // Counts when the dialog opens. A count that returns after the dialog closed
  // is ignored, so the next opening never shows a stale number.
  useEffect(() => {
    if (!open) return;
    let ignore = false;
    fetchCount().then((result) => {
      if (ignore) return;
      if (result?.ok) setClientCount(result.data);
      else closeOnCountFailure();
    });
    return () => {
      ignore = true;
    };
  }, [open]);

  /** Forgets the count and the typed text whenever the dialog closes. */
  function handleOpenChange(next: boolean) {
    if (!next) {
      setClientCount(null);
      setTyped("");
    }
    onOpenChange(next);
  }

  /** Deletes the company after the user confirms. */
  function remove() {
    const confirmName = typed;
    handleOpenChange(false);
    startTransition(async () => {
      const result = await deleteCompany(confirmName);
      if (result.ok) toast.success(companyDeletedMessage(result.data));
      else toast.error(result.error);
    });
  }

  const needsName = clientCount !== null && needsTypedConfirmation(clientCount);
  const canDelete =
    clientCount !== null &&
    !isPending &&
    (!needsName || isConfirmationMatch(typed, name));

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar «{name}»?</AlertDialogTitle>
          <AlertDialogDescription>
            {describeDeletion(clientCount)}
          </AlertDialogDescription>
          {active && (
            <p className="text-sm text-muted-foreground">
              Esta empresa está activa. Si solo quieres ocultarla, usa
              Desactivar.
            </p>
          )}
        </AlertDialogHeader>

        {needsName && (
          <div className="grid gap-2">
            <Label htmlFor={inputId}>Escribe «{name}» para confirmar</Label>
            <Input
              id={inputId}
              value={typed}
              autoComplete="off"
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={!canDelete}
            onClick={remove}
          >
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
