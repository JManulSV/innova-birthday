/**
 * Hash of an email message, used in the idempotency keys of every send.
 *
 * @see SPEC 09, "Idempotency key"
 * @see SPEC 10, "Emails"
 */
import { createHash } from "node:crypto";

import type { EmailMessage } from "./resend";

/**
 * Hashes a complete message, attachments included. The same message always
 * gives the same hash, and any change in it gives another one.
 *
 * @param message - The email to hash.
 * @returns The SHA-256 as hexadecimal text.
 */
export function hashMessage(message: EmailMessage): string {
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

  return hash.digest("hex");
}
