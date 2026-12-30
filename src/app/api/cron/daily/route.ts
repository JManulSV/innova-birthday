/**
 * `GET /api/cron/daily`: the daily scheduled task. The schedule in
 * `vercel.json` calls it every day at 11:00 Mexico time, and it sends the
 * summaries that are due. It has no user session: `CRON_SECRET` authorizes it,
 * and `src/proxy.ts` lets it through.
 *
 * @see BR-09, BR-10
 * @see SPEC 10, "Scheduled task"
 */
import { createHash, timingSafeEqual } from "node:crypto";

import { isRealCalendarDate } from "@/lib/domain/birth-date";
import { todayInMexico } from "@/lib/domain/mexico-date";
import { env } from "@/lib/env";
import { sendDueSummaries, type SummaryOutcome } from "@/lib/summaries";

/** Outcomes that need no attention. Any other one makes the run an error. */
const OK_OUTCOMES: readonly SummaryOutcome[] = [
  "sent",
  "already-sent",
  "no-birthdays",
];

/**
 * Sends the summaries due today.
 *
 * With `next dev` only, `?date=YYYY-MM-DD` replaces today's date, to try
 * another day. Any production build ignores it.
 *
 * @param request - The request, with `Authorization: Bearer <CRON_SECRET>`.
 * @returns The result of each due summary as JSON: 200 when nothing needs
 *   attention, 500 otherwise, so Vercel shows the run as an error. 401 without
 *   detail when the secret does not match or is not configured.
 */
export async function GET(request: Request): Promise<Response> {
  if (!isAuthorized(request)) return new Response(null, { status: 401 });

  const testDate =
    env.NODE_ENV === "development"
      ? new URL(request.url).searchParams.get("date")
      : null;
  if (testDate !== null && !isRealCalendarDate(testDate)) {
    return Response.json({ error: "Invalid date" }, { status: 400 });
  }

  const results = await sendDueSummaries(testDate ?? todayInMexico());
  const isOk = results.every(({ outcome }) => OK_OUTCOMES.includes(outcome));
  return Response.json(results, { status: isOk ? 200 : 500 });
}

/**
 * Checks the secret of the scheduled task.
 *
 * @param request - The request.
 * @returns `true` when the header has the secret. Always `false` when
 *   `CRON_SECRET` is not configured.
 */
function isAuthorized(request: Request): boolean {
  if (!env.CRON_SECRET) return false;
  const received = request.headers.get("authorization") ?? "";
  return isSameText(received, `Bearer ${env.CRON_SECRET}`);
}

/**
 * Compares two texts in constant time, so the answer time says nothing about
 * the secret. Both are hashed first, because the comparison needs equal lengths.
 *
 * @param a - The first text.
 * @param b - The second text.
 * @returns `true` when they are equal.
 */
function isSameText(a: string, b: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}
