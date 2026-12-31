/**
 * The daily greeting (SPEC 13): on a business day, emails the internal
 * recipient the greetings of the covered birthdays that have no successful
 * send yet. The scheduled task calls it at 11:00 and 15:00 Mexico time. It has
 * no user session, so it reads with the service role. Server only.
 *
 * Every email that reaches Resend leaves one `daily` row per client in
 * `email_log`. The answers and the server log never carry names or emails.
 *
 * @see BR-01, BR-03, BR-07, BR-08
 * @see SPEC 13, "Scheduled task"
 */
import "server-only";

import { buildGreetingHref } from "@/lib/birthday-params";
import { listBirthdayClients, type ClientRow } from "@/lib/db/clients";
import {
  insertEmailLog,
  listGreetingSends,
  type EmailLogInsert,
} from "@/lib/db/email-log";
import { listHolidays } from "@/lib/db/holidays";
import { getNotifyEmail } from "@/lib/db/settings";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { addDays } from "@/lib/domain/birthday-period";
import { getCoveredDates } from "@/lib/domain/business-days";
import {
  encodedSize,
  pendingBirthdays,
  splitBySize,
  type PendingBirthday,
} from "@/lib/domain/daily-greeting";
import {
  greetingErrorMessage,
  greetingFileName,
} from "@/lib/domain/greeting-error";
import { MEXICO_TIME_ZONE } from "@/lib/domain/mexico-date";
import {
  buildDailyEmail,
  uniqueFileNames,
  type DailyClient,
} from "@/lib/email/daily-email";
import { hashMessage } from "@/lib/email/message-hash";
import {
  type EmailMessage,
  isEmailConfigured,
  sendEmail,
} from "@/lib/email/resend";
import { env } from "@/lib/env";
import { generateGreeting } from "@/lib/greetings";

/** What a run did. `not-logged` means an email was sent but a row was not written. */
export type DailyOutcome =
  | "sent"
  | "nothing-pending"
  | "not-business-day"
  | "no-recipient"
  | "not-configured"
  | "failed"
  | "not-logged";

/** The result of one run: the date, the outcome and the counts. */
export type DailyResult = {
  date: string;
  outcome: DailyOutcome;
  /** Images sent in an email that Resend accepted. */
  greetings: number;
  /** Clients whose greeting was not sent: no image, or an email Resend refused. */
  failures: number;
};

/** A birthday to greet: the client, the day, and the data of the email. */
type Birthday = { clientId: string; targetDate: string; data: DailyClient };

/** A birthday with its image, ready to attach. */
type Greeting = Birthday & { image: Buffer; fileName: string };

/** A birthday whose image could not be made, with the code for the log. */
type Failure = Birthday & { code: string; reason: string };

/** Totals of a run, filled part by part. */
type Tally = {
  greetings: number;
  failures: number;
  emailsSent: number;
  logged: boolean;
};

/** Days ahead to load holidays, enough to cover any run of non-business days. */
const HOLIDAY_WINDOW_DAYS = 60;

/** Largest encoded size of one email, which leaves room for its text. */
const PART_LIMIT_BYTES = 30 * 1024 * 1024;

/** Postgres error code of a row that breaks a unique index. */
const UNIQUE_VIOLATION = "23505";

/** Reason shown when an image fails for an unexpected error. */
const UNEXPECTED_REASON = "No se pudo generar la imagen.";

/**
 * Sends the daily greeting of a date: the pending greetings of the covered
 * birthdays, in as many emails as the size limit needs.
 *
 * @param today - Today's date in Mexico, `YYYY-MM-DD`.
 * @returns The outcome and the counts of the run.
 * @throws The Supabase error when a read fails before anything is sent.
 * @see BR-01, BR-03, BR-07
 */
export async function sendDailyGreeting(today: string): Promise<DailyResult> {
  const db = createSupabaseAdminClient();

  const covered = await loadCoveredDates(today);
  if (covered.length === 0) return toResult(today, "not-business-day");

  const pending = await loadPending(covered);
  if (pending.length === 0) return toResult(today, "nothing-pending");

  const recipient = await getNotifyEmail(db);
  if (!recipient) return toResult(today, "no-recipient");
  if (!isEmailConfigured()) return toResult(today, "not-configured");

  const made = await makeGreetings(pending);
  return sendParts(today, recipient, made);
}

/**
 * Loads the covered dates of a run: today and the non-business days after it.
 *
 * @param today - Today's date, `YYYY-MM-DD`.
 * @returns The covered dates in order; empty on a non-business day.
 * @throws The Supabase error when the holidays cannot be read.
 */
async function loadCoveredDates(today: string): Promise<string[]> {
  const holidays = await listHolidays(
    { from: today, to: addDays(today, HOLIDAY_WINDOW_DAYS) },
    createSupabaseAdminClient(),
  );
  return getCoveredDates(today, new Set(holidays.map((row) => row.date)));
}

/**
 * Loads the birthdays of the covered dates that still need a greeting.
 *
 * @param covered - The covered dates, in order.
 * @returns The pending birthdays, by covered date.
 * @throws The Supabase error when a read fails.
 */
async function loadPending(
  covered: string[],
): Promise<PendingBirthday<ClientRow>[]> {
  const db = createSupabaseAdminClient();
  const months = [...new Set(covered.map((date) => Number(date.slice(5, 7))))];
  const [clients, sends] = await Promise.all([
    listBirthdayClients({ months }, db),
    listGreetingSends(
      { from: covered[0], to: covered[covered.length - 1] },
      db,
    ),
  ]);
  return pendingBirthdays({ clients, covered, sends });
}

/**
 * Makes the image of each pending birthday, one after the other. A failure of
 * one client does not stop the others.
 *
 * @param pending - The birthdays to greet.
 * @returns The images made and the birthdays whose image could not be made.
 */
async function makeGreetings(
  pending: PendingBirthday<ClientRow>[],
): Promise<{ greetings: Greeting[]; failures: Failure[] }> {
  const greetings: Greeting[] = [];
  const failures: Failure[] = [];

  for (const { client, targetDate } of pending) {
    const birthday = toBirthday(client, targetDate);
    const year = Number(targetDate.slice(0, 4));
    try {
      const made = await generateGreeting(
        client,
        year,
        createSupabaseAdminClient(),
      );
      if (made.ok) {
        greetings.push({
          ...birthday,
          image: made.image,
          fileName: greetingFileName(client.full_name),
        });
      } else {
        failures.push({
          ...birthday,
          code: made.error,
          reason: greetingErrorMessage(made.error),
        });
      }
    } catch (cause) {
      console.error(
        `Daily greeting image failed for ${targetDate}: ${errorCode(cause)}`,
      );
      failures.push({
        ...birthday,
        code: "unexpected",
        reason: UNEXPECTED_REASON,
      });
    }
  }
  return { greetings, failures };
}

/**
 * Builds the data of one birthday for the email, with its link to the greeting.
 *
 * @param client - The client, with the company names joined.
 * @param targetDate - The birthday, `YYYY-MM-DD`.
 * @returns The birthday with the data of the email.
 */
function toBirthday(client: ClientRow, targetDate: string): Birthday {
  const year = Number(targetDate.slice(0, 4));
  const url = `${env.APP_URL}${buildGreetingHref(client.id, year, { view: "day", date: targetDate })}`;
  return {
    clientId: client.id,
    targetDate,
    data: {
      fullName: client.full_name,
      internalCompany: client.internal_company.name,
      clientCompany: client.client_company?.name ?? null,
      email: client.email,
      phone: client.phone,
      targetDate,
      url,
    },
  };
}

/**
 * Splits the images into emails by size and sends them one after the other.
 * A refused email does not stop the next one.
 *
 * @param today - The run date, `YYYY-MM-DD`.
 * @param recipient - The address of the internal recipient.
 * @param made - The images and the failures of the run.
 * @returns The result of the run.
 */
async function sendParts(
  today: string,
  recipient: string,
  made: { greetings: Greeting[]; failures: Failure[] },
): Promise<DailyResult> {
  const groups = splitBySize(
    made.greetings,
    (greeting) => encodedSize(greeting.image.length),
    PART_LIMIT_BYTES,
  );
  // With no images, one email still goes out, with the list of failures.
  const parts = groups.length > 0 ? groups : [[]];
  const tally: Tally = {
    greetings: 0,
    failures: made.failures.length,
    emailsSent: 0,
    logged: true,
  };

  for (const [index, greetings] of parts.entries()) {
    const accepted = await sendPart({
      today,
      recipient,
      greetings,
      failures: index === 0 ? made.failures : [],
      part: index + 1,
      parts: parts.length,
    });
    if (accepted.ok) {
      tally.greetings += greetings.length;
      tally.emailsSent += 1;
    } else {
      tally.failures += greetings.length;
    }
    tally.logged = tally.logged && accepted.logged;
  }

  return toResult(today, outcomeOf(tally), tally);
}

/**
 * Sends one email part and writes its rows: one per client, as the table of
 * SPEC 13 says.
 *
 * @param part.today - The run date.
 * @param part.recipient - The address of the internal recipient.
 * @param part.greetings - The images of this part.
 * @param part.failures - The failures listed in this part (first part only).
 * @param part.part - Number of this part, from 1.
 * @param part.parts - Total number of parts.
 * @returns Whether Resend accepted the email, and whether every row was written.
 */
async function sendPart(part: {
  today: string;
  recipient: string;
  greetings: Greeting[];
  failures: Failure[];
  part: number;
  parts: number;
}): Promise<{ ok: boolean; logged: boolean }> {
  const { today, recipient, greetings, failures } = part;
  const names = uniqueFileNames(greetings.map((greeting) => greeting.fileName));
  const content = buildDailyEmail({
    today,
    greetings: greetings.map((greeting) => greeting.data),
    failures: failures.map((failure) => ({
      ...failure.data,
      reason: failure.reason,
    })),
    part: part.part,
    parts: part.parts,
  });
  const message: EmailMessage = {
    to: recipient,
    ...content,
    attachments: greetings.map((greeting, index) => ({
      filename: names[index],
      content: greeting.image,
    })),
  };

  const result = await sendEmail(
    message,
    idempotencyKey(today, message, greetings.length > 0),
  );
  if (!result.ok) {
    // Only the error name: the message can hold the recipient's address.
    console.error(
      `Daily greeting part ${part.part} of ${part.parts} refused: ${result.error.split(":")[0]}`,
    );
  }

  const rows: EmailLogInsert[] = [
    ...greetings.map((greeting) => sentRow(greeting, recipient, result)),
    ...failures.map((failure) => failureRow(failure, recipient)),
  ];
  let logged = true;
  for (const row of rows) {
    if (!(await writeRow(row))) logged = false;
  }

  return { ok: result.ok, logged };
}

/**
 * Builds the key that makes Resend send an email once. With attachments the
 * hash is enough. Without them the hour is added, so the 15:00 list is not
 * taken as a repeat of the 11:00 one (SPEC 13).
 *
 * @param today - The run date.
 * @param message - The complete message.
 * @param hasAttachments - Whether the email carries images.
 * @returns The key `daily/<today>/<hash>` or `daily/<today>/<hour>/<hash>`.
 */
function idempotencyKey(
  today: string,
  message: EmailMessage,
  hasAttachments: boolean,
): string {
  const hash = hashMessage(message);
  return hasAttachments
    ? `daily/${today}/${hash}`
    : `daily/${today}/${currentHourInMexico()}/${hash}`;
}

/**
 * Returns the current hour in Mexico, `00` to `23`.
 *
 * @returns The hour as two digits.
 */
function currentHourInMexico(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: MEXICO_TIME_ZONE,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}

/**
 * Builds the row of a greeting that was in an email, sent or refused.
 *
 * @param greeting - The birthday and its image.
 * @param recipient - The address it was sent to.
 * @param result - Resend's answer for the email.
 * @returns The row for `email_log`.
 */
function sentRow(
  greeting: Greeting,
  recipient: string,
  result: Awaited<ReturnType<typeof sendEmail>>,
): EmailLogInsert {
  return {
    type: "daily",
    client_id: greeting.clientId,
    target_date: greeting.targetDate,
    recipient,
    status: result.ok ? "sent" : "failed",
    provider_id: result.ok ? result.providerId : null,
    error: result.ok ? null : result.error,
  };
}

/**
 * Builds the row of a birthday whose image could not be made.
 *
 * @param failure - The birthday and the code of its error.
 * @param recipient - The address the list was addressed to.
 * @returns The row for `email_log`.
 */
function failureRow(failure: Failure, recipient: string): EmailLogInsert {
  return {
    type: "daily",
    client_id: failure.clientId,
    target_date: failure.targetDate,
    recipient,
    status: "failed",
    provider_id: null,
    error: `greeting_error: ${failure.code}`,
  };
}

/**
 * Writes one row. A unique violation means another delivery already wrote it,
 * so it counts as written.
 *
 * @param row - The row to write.
 * @returns `false` when the row could not be written.
 */
async function writeRow(row: EmailLogInsert): Promise<boolean> {
  try {
    await insertEmailLog(row);
    return true;
  } catch (cause) {
    if (errorCode(cause) === UNIQUE_VIOLATION) return true;
    console.error(
      `email_log insert failed for daily ${row.target_date}: ${errorCode(cause)}`,
    );
    return false;
  }
}

/**
 * Decides the outcome of a run that reached the send step.
 *
 * @param tally - The totals of the run.
 * @returns `failed` when no email was accepted, `not-logged` when one was but
 *   a row was not written, and `sent` otherwise.
 */
function outcomeOf(tally: Tally): DailyOutcome {
  if (tally.emailsSent === 0) return "failed";
  return tally.logged ? "sent" : "not-logged";
}

/**
 * Builds the result of a run.
 *
 * @param date - The run date.
 * @param outcome - What happened.
 * @param tally - The totals, when the run reached the send step.
 * @returns The result for the route.
 */
function toResult(
  date: string,
  outcome: DailyOutcome,
  tally?: Tally,
): DailyResult {
  return {
    date,
    outcome,
    greetings: tally?.greetings ?? 0,
    failures: tally?.failures ?? 0,
  };
}

/**
 * Returns the Postgres code of an error, or its name, never its message (the
 * message can hold personal data).
 *
 * @param cause - The value that was thrown.
 * @returns The code, the error name, or `unknown`.
 */
function errorCode(cause: unknown): string {
  if (typeof cause === "object" && cause !== null && "code" in cause)
    return String(cause.code);
  if (cause instanceof Error) return cause.name;
  return "unknown";
}
