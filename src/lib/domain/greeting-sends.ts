/**
 * Summaries of the greeting sends of a birthday (SPEC 09). A birthday can have
 * several sends: a success, then a failed resend, and so on. The screens show
 * one summary per birthday. Pure functions; dates are `YYYY-MM-DD` strings and
 * instants are ISO strings.
 *
 * @see SPEC 09, "Domain functions"
 * @see docs/business-rules.md (BR-07)
 */

/** One row of the send log, as the screens need it. */
export type GreetingSend = {
  clientId: string;
  /** The birthday sent, `YYYY-MM-DD` (BR-04). */
  targetDate: string;
  status: "sent" | "failed";
  recipient: string;
  /** When the attempt was made, as an ISO instant. */
  sentAt: string;
};

/** What a birthday's sends say: the latest one shown and how many succeeded. */
export type SendSummary = {
  status: "sent" | "failed";
  recipient: string;
  sentAt: string;
  /** Number of successful sends of this birthday, so far. */
  sentCount: number;
};

/**
 * Summarizes the sends of one birthday. A successful send wins over later
 * failures (BR-07): the summary shows the latest success, and if there was
 * none, the latest failure.
 *
 * @param sends - The sends of one birthday (one client, one target date).
 * @returns The summary, or `null` when there are no sends.
 * @example
 * // a success at 09:00, then a failed resend at 10:00
 * summarizeSends([ok09, fail10]) // { status: "sent", sentAt: ok09, sentCount: 1, ... }
 */
export function summarizeSends(sends: GreetingSend[]): SendSummary | null {
  if (sends.length === 0) return null;

  const successes = sends.filter((send) => send.status === "sent");
  const latest = latestOf(successes.length > 0 ? successes : sends);

  return {
    status: latest.status,
    recipient: latest.recipient,
    sentAt: latest.sentAt,
    sentCount: successes.length,
  };
}

/**
 * Builds the key of one birthday: the client and the day sent.
 *
 * @param clientId - Id of the client.
 * @param targetDate - The birthday sent, `YYYY-MM-DD`.
 * @returns The key used by {@link summarizeByBirthday}.
 */
export function birthdayKey(clientId: string, targetDate: string): string {
  return `${clientId}|${targetDate}`;
}

/**
 * Summarizes the sends of many birthdays at once, one summary per birthday.
 * Sends of the same client on different years are kept apart, because the
 * target date is part of the key.
 *
 * @param sends - Sends of any clients and birthdays.
 * @returns Summaries keyed by {@link birthdayKey}. Birthdays without sends are absent.
 */
export function summarizeByBirthday(
  sends: GreetingSend[],
): Map<string, SendSummary> {
  const groups = new Map<string, GreetingSend[]>();
  for (const send of sends) {
    const key = birthdayKey(send.clientId, send.targetDate);
    groups.set(key, [...(groups.get(key) ?? []), send]);
  }

  const summaries = new Map<string, SendSummary>();
  for (const [key, group] of groups) {
    const summary = summarizeSends(group);
    if (summary) summaries.set(key, summary);
  }
  return summaries;
}

/**
 * Returns the send with the latest instant. The list must not be empty.
 *
 * @param sends - Non-empty list of sends.
 * @returns The send with the latest `sentAt`.
 */
function latestOf(sends: GreetingSend[]): GreetingSend {
  return sends.reduce((latest, send) =>
    Date.parse(send.sentAt) > Date.parse(latest.sentAt) ? send : latest,
  );
}
