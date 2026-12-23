/**
 * Confirmation shown when a new or reactivated template would replace the
 * active one of the same company and audience. Confirming replaces exactly the
 * template named here; Cancelar keeps the form as it is.
 *
 * @see SPEC 06, "Interface text" (replace dialog)
 */
"use client";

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

/** Props of {@link ReplaceTemplateDialog}. */
type Props = {
  /** The active template to replace, or `null` when the dialog is closed. */
  conflict: { id: string; name: string } | null;
  /** Name of the internal company, for the text. */
  companyName: string;
  /** Spanish label of the audience, for the text. */
  audienceLabel: string;
  /** Called when the user cancels or closes the dialog. */
  onCancel: () => void;
  /** Called when the user confirms the replacement of `conflict`. */
  onConfirm: () => void;
};

/**
 * Asks before deactivating the active template of the same company and audience.
 *
 * @param props - See {@link Props}.
 */
export function ReplaceTemplateDialog({
  conflict,
  companyName,
  audienceLabel,
  onCancel,
  onConfirm,
}: Props) {
  return (
    <AlertDialog
      open={conflict !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Reemplazar la plantilla activa?</AlertDialogTitle>
          <AlertDialogDescription>
            «{conflict?.name}» ya está activa para {companyName} y audiencia{" "}
            {audienceLabel}. Si continúas, se desactivará.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Reemplazar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
