/**
 * Which birthdays the daily greeting still has to send, and how to split the
 * images into emails of a size that Resend accepts (SPEC 13). Pure functions:
 * the caller loads the clients, the covered dates and the sends.
 *
 * @see SPEC 13, "Domain functions"
 * @see docs/business-rules.md (BR-04, BR-05, BR-07)
 */
import { birthdayToGreet } from "./birthdays";
import type { GreetingSend } from "./greeting-sends";

/** A birthday that still needs a greeting: the client and the day it is for. */
export type PendingBirthday<T> = {
  client: T;
  /** The covered date that is the birthday, `YYYY-MM-DD` (BR-04). */
  targetDate: string;
};

/**
 * Returns the birthdays of the covered dates that have no successful send yet.
 * A successful send of any kind counts; a failed one does not (BR-07). The
 * target date is the covered date, in its own year (BR-04), so a client born
 * on January 2 is greeted on 2027-01-02 when that date is covered.
 *
 * @param input.clients - Active clients with their id and birth date.
 * @param input.covered - Covered dates of the run, `YYYY-MM-DD`, in order.
 * @param input.sends - Send log rows of the covered dates.
 * @returns The pending birthdays, by covered date. Clients keep their input order.
 * @example
 * pendingBirthdays({ clients, covered: ["2027-01-02"], sends: [] })
 * // [{ client, targetDate: "2027-01-02" }] for a client born on January 2
 * @see BR-04
 * @see BR-07
 */
export function pendingBirthdays<
  T extends { id: string; birth_date: string },
>(input: {
  clients: T[];
  covered: string[];
  sends: GreetingSend[];
}): PendingBirthday<T>[] {
  const pending: PendingBirthday<T>[] = [];

  for (const targetDate of input.covered) {
    const year = Number(targetDate.slice(0, 4));
    for (const client of input.clients) {
      if (birthdayToGreet(client.birth_date, year) !== targetDate) continue;
      if (hasSuccessfulSend(input.sends, client.id, targetDate)) continue;
      pending.push({ client, targetDate });
    }
  }
  return pending;
}

/**
 * Checks whether a birthday already has a successful send, manual or daily.
 *
 * @param sends - Send log rows to search.
 * @param clientId - Id of the client.
 * @param targetDate - The birthday sent, `YYYY-MM-DD`.
 * @returns `true` when one of the sends is a success for that birthday.
 */
function hasSuccessfulSend(
  sends: GreetingSend[],
  clientId: string,
  targetDate: string,
): boolean {
  return sends.some(
    (send) =>
      send.clientId === clientId &&
      send.targetDate === targetDate &&
      send.status === "sent",
  );
}

/**
 * Returns the size of a base64-encoded attachment, which is how Resend counts
 * the size of an email (4 characters for every 3 bytes, padded).
 *
 * @param bytes - Size of the file in bytes.
 * @returns Size of its base64 text, in bytes.
 * @example
 * encodedSize(3) // 4
 * encodedSize(4) // 8
 */
export function encodedSize(bytes: number): number {
  return 4 * Math.ceil(bytes / 3);
}

/**
 * Splits items into groups whose total size stays within a limit, keeping the
 * order. An item heavier than the limit goes alone in its own group, because
 * it cannot fit in any other.
 *
 * @param items - Items to split, in order.
 * @param sizeOf - Returns the size of one item.
 * @param limit - Maximum total size of a group.
 * @returns The groups, in order. Empty when there are no items.
 * @example
 * splitBySize([5, 5, 9], (n) => n, 10) // [[5, 5], [9]]
 * @see SPEC 13, "Scheduled task"
 */
export function splitBySize<T>(
  items: T[],
  sizeOf: (item: T) => number,
  limit: number,
): T[][] {
  const groups: T[][] = [];
  let current: T[] = [];
  let currentSize = 0;

  for (const item of items) {
    const size = sizeOf(item);
    const fits = currentSize + size <= limit;

    if (current.length > 0 && !fits) {
      groups.push(current);
      current = [];
      currentSize = 0;
    }
    current.push(item);
    currentSize += size;

    if (size > limit) {
      groups.push(current);
      current = [];
      currentSize = 0;
    }
  }

  if (current.length > 0) groups.push(current);
  return groups;
}
