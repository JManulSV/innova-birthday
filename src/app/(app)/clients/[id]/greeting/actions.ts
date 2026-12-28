/**
 * Server Action for the manual send of a greeting (SPEC 09): generates the
 * image, emails it to the recipient of Ajustes and logs the attempt. It checks
 * the session, validates the id and the year, and returns a typed result.
 * Nothing is logged before the email reaches Resend.
 *
 * @see SPEC 09, "sendGreeting"
 */
"use server";

import { createHash } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { buildGreetingHref } from "@/lib/birthday-params";
import { getClient } from "@/lib/db/clients";
import { insertEmailLog, listGreetingSends } from "@/lib/db/email-log";
import { getNotifyEmail } from "@/lib/db/settings";
import { birthdayToGreet } from "@/lib/domain/birthdays";
import {
  greetingErrorMessage,
  greetingFileName,
} from "@/lib/domain/greeting-error";
import { summarizeSends } from "@/lib/domain/greeting-sends";
import { buildGreetingEmail } from "@/lib/email/greeting-email";
import {
  type EmailMessage,
  isEmailConfigured,
  sendEmail,
} from "@/lib/email/resend";
import { env } from "@/lib/env";
import { generateGreeting } from "@/lib/greetings";

/** What the greeting page shows after a send attempt (SPEC 09). */
export type SendGreetingResult =
  | { ok: true; recipient: string }
  | { ok: false; reason: "already-sent"; sentAt: string; recipient: string }
  | { ok: false; reason: "error"; message: string };

/** Messages in Spanish for each stop (SPEC 09, "Interface text"). */
const MESSAGES = {
  notFound: "No se encontró el cliente.",
  notBirthday: "Esa fecha no es un cumpleaños de este cliente.",
  noRecipient: "Falta el correo del destinatario.",
  notConfigured: "El envío de correos todavía no está configurado.",
  sendFailed: "No se pudo enviar la felicitación. Vuelve a intentarlo.",
  notLogged:
    "La felicitación se envió, pero no se pudo guardar en el historial. No la envíes otra vez.",
} as const;

/**
 * Builds a failed result with a message for the user.
 *
 * @param message - The Spanish message to show.
 * @returns The `error` result.
 */
function fail(message: string): SendGreetingResult {
  return { ok: false, reason: "error", message };
}

/**
 * Sends the greeting of one client for one birthday year (SPEC 09, steps 1 to 7).
 * A successful send blocks a second one unless the user confirmed it.
 *
 * @param clientId - UUID of the client.
 * @param year - Year of the birthday, from 2000 to 2100.
 * @param confirmResend - `true` when the user confirmed sending again.
 * @returns The result for the page: sent, already sent, or the error message.
 * @throws The session error when there is no signed-in user.
 * @see BR-07
 */
export async function sendGreeting(
  clientId: string,
  year: number,
  confirmResend: boolean,
): Promise<SendGreetingResult> {
  await requireUser();

  const validId = z.uuid().safeParse(clientId);
  const validYear = z.number().int().min(2000).max(2100).safeParse(year);
  if (!validId.success) return fail(MESSAGES.notFound);
  if (!validYear.success) return fail(MESSAGES.notBirthday);

  const client = await getClient(validId.data);
  if (!client) return fail(MESSAGES.notFound);

  const targetDate = birthdayToGreet(client.birth_date, validYear.data);
  if (!targetDate) return fail(MESSAGES.notBirthday);

  const recipient = await getNotifyEmail();
  if (!recipient) return fail(MESSAGES.noRecipient);
  if (!isEmailConfigured()) return fail(MESSAGES.notConfigured);

  const previous = summarizeSends(
    await listGreetingSends({
      from: targetDate,
      to: targetDate,
      clientId: client.id,
    }),
  );
  if (previous && previous.sentCount > 0 && !confirmResend) {
    return {
      ok: false,
      reason: "already-sent",
      sentAt: previous.sentAt,
      recipient: previous.recipient,
    };
  }

  const greeting = await generateGreeting(client, validYear.data);
  if (!greeting.ok) return fail(greetingErrorMessage(greeting.error));

  const url = `${env.APP_URL}${buildGreetingHref(client.id, validYear.data, { view: "day", date: targetDate })}`;
  const content = buildGreetingEmail({
    fullName: client.full_name,
    internalCompany: client.internal_company.name,
    clientCompany: client.client_company?.name ?? null,
    email: client.email,
    phone: client.phone,
    targetDate,
    url,
  });
  const message: EmailMessage = {
    to: recipient,
    ...content,
    attachments: [
      {
        filename: greetingFileName(client.full_name),
        content: greeting.image,
      },
    ],
  };

  const sentCount = previous?.sentCount ?? 0;
  const result = await sendEmail(
    message,
    idempotencyKey(client.id, targetDate, sentCount, message),
  );

  return finishAttempt({ clientId: client.id, targetDate, recipient, result });
}

/**
 * Writes the log row of an attempt that reached Resend, then refreshes the
 * pages that show sends. A write that fails after a successful send is
 * reported as "not logged", so the user does not send it again.
 *
 * @param attempt - The client, the target date, the recipient and Resend's answer.
 * @returns The result for the page.
 */
async function finishAttempt(attempt: {
  clientId: string;
  targetDate: string;
  recipient: string;
  result: Awaited<ReturnType<typeof sendEmail>>;
}): Promise<SendGreetingResult> {
  const { clientId, targetDate, recipient, result } = attempt;

  try {
    await insertEmailLog({
      type: "manual",
      client_id: clientId,
      target_date: targetDate,
      recipient,
      status: result.ok ? "sent" : "failed",
      provider_id: result.ok ? result.providerId : null,
      error: result.ok ? null : result.error,
    });
  } catch (cause) {
    // Server log: ids and the error name only, never names, emails or phones.
    console.error(
      `email_log insert failed for client ${clientId} on ${targetDate}: ${errorName(cause)}`,
    );
    return fail(result.ok ? MESSAGES.notLogged : MESSAGES.sendFailed);
  }

  revalidatePath("/birthdays");
  revalidatePath(`/clients/${clientId}/greeting`);

  if (!result.ok) {
    console.error(
      `Greeting send failed for client ${clientId} on ${targetDate}: ${result.error.split(":")[0]}`,
    );
    return fail(MESSAGES.sendFailed);
  }
  return { ok: true, recipient };
}

/**
 * Builds the idempotency key of a send (SPEC 09). The same message sent twice
 * at the same time gets the same key, so Resend sends it once. A confirmed
 * resend has a higher `sentCount`, and a changed message has another hash, so
 * both are sent.
 *
 * @param clientId - UUID of the client.
 * @param targetDate - The birthday sent, `YYYY-MM-DD`.
 * @param sentCount - Successful sends of this birthday so far.
 * @param message - The complete message, attachment included.
 * @returns The key `manual/<clientId>/<targetDate>/<sentCount>/<sha256>`.
 */
function idempotencyKey(
  clientId: string,
  targetDate: string,
  sentCount: number,
  message: EmailMessage,
): string {
  const hash = createHash("sha256");
  for (const part of [
    message.to,
    message.subject,
    message.html,
    message.text,
  ]) {
    hash.update(part).update("\0");
  }
  for (const attachment of message.attachments) hash.update(attachment.content);

  return `manual/${clientId}/${targetDate}/${sentCount}/${hash.digest("hex")}`;
}

/**
 * Returns the name of an error, without its message (the message can hold
 * personal data).
 *
 * @param cause - The value that was thrown.
 * @returns The error name, or `unknown`.
 */
function errorName(cause: unknown): string {
  if (cause instanceof Error) return cause.name;
  if (typeof cause === "object" && cause !== null && "code" in cause)
    return String(cause.code);
  return "unknown";
}
