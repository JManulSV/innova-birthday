/**
 * Sends the summary emails that are due on a date: the weekly one (E3) and the
 * monthly one (E4). The scheduled task calls it, so it has no user session and
 * reads with the service role. Server only.
 *
 * Every email that reaches Resend leaves one row in `email_log`. The answers
 * and the server log never carry names or emails.
 *
 * @see BR-09, BR-10
 * @see SPEC 10, "Scheduled task"
 */
import "server-only";

import { buildBirthdaysHref } from "@/lib/birthday-params";
import { listBirthdayClients } from "@/lib/db/clients";
import {
  hasSentSummary,
  insertEmailLog,
  listGreetingSends,
} from "@/lib/db/email-log";
import { getNotifyEmail } from "@/lib/db/settings";
import { createSupabaseAdminClient } from "@/lib/db/supabase-admin";
import { listAllActiveTemplates } from "@/lib/db/templates";
import {
  buildBirthdayDays,
  type BirthdayDay,
} from "@/lib/domain/birthday-days";
import {
  monthsInPeriod,
  type BirthdayPeriod,
} from "@/lib/domain/birthday-period";
import { breakdownByWeek } from "@/lib/domain/monthly-breakdown";
import {
  dueSummaries,
  type DueSummary,
  type SummaryType,
} from "@/lib/domain/summary-schedule";
import { hashMessage } from "@/lib/email/message-hash";
import {
  isEmailConfigured,
  sendEmail,
  type EmailMessage,
} from "@/lib/email/resend";
import {
  buildMonthlySummaryEmail,
  buildWeeklySummaryEmail,
  type SummaryEmail,
} from "@/lib/email/summary-email";
import { env } from "@/lib/env";

/**
 * What happened with a summary. `not-logged` means that the email was sent but
 * its row could not be written, so it can be sent again the next day.
 */
export type SummaryOutcome =
  | "sent"
  | "already-sent"
  | "no-birthdays"
  | "no-recipient"
  | "not-configured"
  | "failed"
  | "not-logged";

/** The outcome of one due summary. */
export type SummaryResult = {
  type: SummaryType;
  /** First day of the period, `YYYY-MM-DD`. */
  periodStart: string;
  outcome: SummaryOutcome;
};

/** Postgres error code of a row that breaks a unique index. */
const UNIQUE_VIOLATION = "23505";

/**
 * Sends the summaries due on a date, one after the other. An error in one of
 * them gives `failed` and does not stop the other.
 *
 * @param today - Today's date in Mexico, `YYYY-MM-DD`.
 * @returns One result per due summary, monthly first; empty when nothing is due.
 * @see BR-09, BR-10
 */
export async function sendDueSummaries(
  today: string,
): Promise<SummaryResult[]> {
  const results: SummaryResult[] = [];

  for (const summary of dueSummaries(today)) {
    const periodStart = summary.period.from;
    let outcome: SummaryOutcome;
    try {
      outcome = await sendSummary(summary);
    } catch (cause) {
      logProblem(summary, errorName(cause));
      outcome = "failed";
    }
    console.info(`Summary ${summary.type} ${periodStart}: ${outcome}`);
    results.push({ type: summary.type, periodStart, outcome });
  }

  return results;
}

/**
 * Sends one summary, unless it was already sent or there is nothing to send.
 *
 * @param summary - The due summary.
 * @returns What happened.
 * @throws When the data cannot be read. Nothing was sent in that case.
 */
async function sendSummary(summary: DueSummary): Promise<SummaryOutcome> {
  const { type, period } = summary;
  if (await hasSentSummary(type, period.from)) return "already-sent";

  const days = await loadBirthdayDays(period);
  if (days.length === 0) return "no-birthdays";

  const recipient = await getNotifyEmail(createSupabaseAdminClient());
  if (!recipient) return "no-recipient";
  if (!isEmailConfigured()) return "not-configured";

  const message: EmailMessage = {
    to: recipient,
    ...buildSummaryEmail(summary, days),
    attachments: [],
  };
  const result = await sendEmail(
    message,
    `${type}/${period.from}/${hashMessage(message)}`,
  );

  return logAttempt(summary, recipient, result);
}

/**
 * Loads the birthdays of a period, as the Cumpleaños screen shows them.
 *
 * @param period - The week or month.
 * @returns The days with birthdays, in date order.
 * @throws The Supabase error when a query fails.
 */
async function loadBirthdayDays(
  period: BirthdayPeriod,
): Promise<BirthdayDay[]> {
  const db = createSupabaseAdminClient();
  const [clients, templates, sends] = await Promise.all([
    listBirthdayClients({ months: monthsInPeriod(period) }, db),
    listAllActiveTemplates(db),
    listGreetingSends(period, db),
  ]);
  return buildBirthdayDays({ clients, period, templates, sends });
}

/**
 * Builds the email of a summary, with the link to its period in Cumpleaños.
 *
 * @param summary - The due summary.
 * @param days - The days with birthdays of its period.
 * @returns The subject, the HTML and the text.
 */
function buildSummaryEmail(
  { type, period }: DueSummary,
  days: BirthdayDay[],
): SummaryEmail {
  const view = type === "weekly" ? "week" : "month";
  const url = `${env.APP_URL}${buildBirthdaysHref({ view, date: period.from })}`;

  if (type === "weekly") return buildWeeklySummaryEmail({ period, days, url });
  return buildMonthlySummaryEmail({
    period,
    breakdown: breakdownByWeek(days, period),
    url,
  });
}

/**
 * Writes the log row of an attempt that reached Resend.
 *
 * @param summary - The summary of the attempt.
 * @param recipient - The address it was sent to.
 * @param result - Resend's answer.
 * @returns The outcome of the summary, given the answer and the write.
 */
async function logAttempt(
  summary: DueSummary,
  recipient: string,
  result: Awaited<ReturnType<typeof sendEmail>>,
): Promise<SummaryOutcome> {
  // Only the error name: the message can hold the recipient's address.
  if (!result.ok) logProblem(summary, result.error.split(":")[0]);

  try {
    await insertEmailLog({
      type: summary.type,
      period_start: summary.period.from,
      recipient,
      status: result.ok ? "sent" : "failed",
      provider_id: result.ok ? result.providerId : null,
      error: result.ok ? null : result.error,
    });
  } catch (cause) {
    // Two deliveries at the same time: the other one already wrote the row,
    // and the idempotency key made Resend send a single email.
    if (result.ok && errorName(cause) === UNIQUE_VIOLATION)
      return "already-sent";
    logProblem(summary, `email_log insert ${errorName(cause)}`);
    return result.ok ? "not-logged" : "failed";
  }

  return result.ok ? "sent" : "failed";
}

/**
 * Writes a problem to the server log, without names or emails.
 *
 * @param summary - The summary that had the problem.
 * @param reason - The error name or code.
 */
function logProblem({ type, period }: DueSummary, reason: string): void {
  console.error(`Summary ${type} ${period.from} problem: ${reason}`);
}

/**
 * Returns the code or the name of an error, without its message (the message
 * can hold personal data).
 *
 * @param cause - The value that was thrown.
 * @returns The Postgres code when there is one, the error name, or `unknown`.
 */
function errorName(cause: unknown): string {
  if (typeof cause === "object" && cause !== null && "code" in cause)
    return String(cause.code);
  if (cause instanceof Error) return cause.name;
  return "unknown";
}
