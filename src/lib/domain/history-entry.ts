/**
 * Shape of one row of Historial and the Spanish labels derived from it. Pure
 * functions; the database read lives in `src/lib/db/email-log.ts`.
 *
 * @see SPEC 11, "Domain functions"
 */
import { periodTitle } from "@/lib/domain/birthday-labels";
import { getPeriod } from "@/lib/domain/birthday-period";

/** One attempt of `email_log`, as Historial reads it. */
export type HistoryRow = {
  id: string;
  type: "manual" | "daily" | "weekly" | "monthly";
  status: "sent" | "failed";
  clientId: string | null;
  clientName: string | null;
  /** The birthday as `YYYY-MM-DD`, for greetings. */
  targetDate: string | null;
  /** The Monday or day 1 of a summary as `YYYY-MM-DD`. */
  periodStart: string | null;
  recipient: string;
  error: string | null;
  /** When the attempt was logged, as an ISO instant. */
  sentAt: string;
};

/**
 * Spanish name of an email type, as shown in the Tipo column and the type filter.
 *
 * @param type - The type stored in `email_log`.
 * @returns The label, such as "Resumen semanal".
 */
export function emailTypeLabel(type: HistoryRow["type"]): string {
  switch (type) {
    case "manual":
      return "Felicitación manual";
    case "daily":
      return "Felicitación diaria";
    case "weekly":
      return "Resumen semanal";
    case "monthly":
      return "Resumen mensual";
  }
}

/**
 * What the email was about. A greeting names the client and its birthday. A
 * summary names its period, and has no detail line.
 *
 * @param row - The attempt to describe.
 * @returns `title` in bold and `detail` below it, or `null` for no detail. An
 *   empty `title` means the row lacks the date or client that the type needs.
 * @example
 * historySubject({ ...row, type: "monthly", periodStart: "2027-01-01" })
 * // { title: "Enero de 2027", detail: null }
 * @see SPEC 11, "Domain functions"
 */
export function historySubject(row: HistoryRow): {
  title: string;
  detail: string | null;
} {
  if (row.type === "weekly" || row.type === "monthly") {
    if (row.periodStart === null) return { title: "", detail: null };
    const view = row.type === "weekly" ? "week" : "month";
    return {
      title: periodTitle(view, getPeriod(view, row.periodStart)),
      detail: null,
    };
  }

  const birthday =
    row.targetDate === null
      ? null
      : periodTitle("day", { from: row.targetDate, to: row.targetDate });
  return {
    title: row.clientName ?? "",
    detail: birthday === null ? null : `Cumpleaños: ${birthday}`,
  };
}
