/**
 * The "Enviar" button of the greeting page, with its confirmation dialog and
 * toasts (SPEC 09). The first send goes without confirmation. When the
 * greeting was already sent, the button says "Volver a enviar" and asks first;
 * the same happens when another tab sent it in the meantime.
 *
 * @see SPEC 09, "Screens" and "Interface text (Spanish)"
 */
"use client";

import { Loader2 } from "lucide-react";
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
import { formatMexicoDateTime } from "@/lib/domain/mexico-date";
import type { SendSummary } from "@/lib/domain/greeting-sends";

import { sendGreeting } from "../actions";

/** Props of {@link SendGreeting}. */
type Props = {
  clientId: string;
  /** Year of the birthday shown on the page. */
  year: number;
  /** The latest summary of this birthday, or `null` when it was never sent. */
  last: SendSummary | null;
};

/** The send that the confirmation dialog asks about. */
type PendingResend = { sentAt: string; recipient: string };

/**
 * Renders the send button, the "Volver a enviar" dialog and the result messages.
 *
 * @param props - The client, the year and the last send.
 */
export function SendGreeting({ clientId, year, last }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [pendingResend, setPendingResend] = useState<PendingResend | null>(
    null,
  );

  const wasSent = last?.status === "sent";

  /**
   * Sends the greeting. Shows the dialog when the server says it was already sent.
   *
   * @param confirmResend - `true` when the user confirmed sending again.
   */
  function send(confirmResend: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await sendGreeting(clientId, year, confirmResend);

      if (result.ok) {
        toast.success(`Felicitación enviada a ${result.recipient}.`);
        router.refresh();
      } else if (result.reason === "already-sent") {
        setPendingResend({
          sentAt: result.sentAt,
          recipient: result.recipient,
        });
      } else {
        setError(result.message);
      }
    });
  }

  /** Opens the dialog for a resend, or sends at once the first time. */
  function handleClick() {
    if (wasSent && last) {
      setPendingResend({ sentAt: last.sentAt, recipient: last.recipient });
      return;
    }
    send(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button onClick={handleClick} disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" aria-hidden />}
          {isPending ? "Enviando…" : wasSent ? "Volver a enviar" : "Enviar"}
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <AlertDialog
        open={pendingResend !== null}
        onOpenChange={(open) => {
          if (!open) setPendingResend(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Volver a enviar la felicitación?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingResend &&
                `Ya se envió el ${formatMexicoDateTime(pendingResend.sentAt)} a ${pendingResend.recipient}. Se enviará otro correo a ${pendingResend.recipient}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setPendingResend(null);
                send(true);
              }}
            >
              Volver a enviar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
