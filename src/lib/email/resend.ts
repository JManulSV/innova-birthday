/**
 * Sends email with Resend (SPEC 09). Server only: it reads the API key from
 * `env`. Both the errors Resend returns and the network errors it throws come
 * back as `{ ok: false }`, so the caller decides what the user sees.
 *
 * @see SPEC 09, "Email"
 */
import "server-only";

import { Resend } from "resend";

import { env } from "@/lib/env";

/**
 * Sender of every email. It is the test sender of Resend: it only delivers to
 * the address of the Resend account until a domain of our own is set up.
 */
export const SENDER = "InnovaBirthday <onboarding@resend.dev>";

/** One email to send, with its attachments. */
export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments: { filename: string; content: Buffer }[];
};

/**
 * Whether sending is configured: `RESEND_API_KEY` is set and not empty.
 *
 * @returns `true` when emails can be sent.
 */
export function isEmailConfigured(): boolean {
  return env.RESEND_API_KEY !== undefined;
}

/**
 * Sends one email. The idempotency key makes Resend send the message only once
 * within 24 hours, even when the same request arrives twice (double click).
 *
 * @param message - The email to send.
 * @param idempotencyKey - Key that identifies this send (SPEC 09, "Idempotency key").
 * @returns The Resend message id, or the error as `name: message`.
 */
export async function sendEmail(
  message: EmailMessage,
  idempotencyKey: string,
): Promise<{ ok: true; providerId: string } | { ok: false; error: string }> {
  if (!env.RESEND_API_KEY) {
    return { ok: false, error: "RESEND_API_KEY no está configurada." };
  }

  try {
    const resend = new Resend(env.RESEND_API_KEY);
    const { data, error } = await resend.emails.send(
      {
        from: SENDER,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
        attachments: message.attachments,
      },
      { idempotencyKey },
    );

    if (error) return { ok: false, error: `${error.name}: ${error.message}` };
    return { ok: true, providerId: data.id };
  } catch (cause) {
    return { ok: false, error: describeError(cause) };
  }
}

/**
 * Describes a thrown error as `name: message`, as Resend's own errors are.
 *
 * @param cause - The value that was thrown.
 * @returns The description of the error.
 */
function describeError(cause: unknown): string {
  if (cause instanceof Error) return `${cause.name}: ${cause.message}`;
  return String(cause);
}
