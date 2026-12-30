/**
 * Rows of Historial: a table on desktop and stacked cards on phones. Both show
 * the same data: send date, type, content, recipient and result, with the cause
 * of a failure and a link to what the email was about.
 *
 * @see SPEC 11, "Screen"
 */
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buildBirthdaysHref, buildGreetingHref } from "@/lib/birthday-params";
import {
  emailTypeLabel,
  historySubject,
  type HistoryRow,
} from "@/lib/domain/history-entry";
import { formatMexicoDateTime } from "@/lib/domain/mexico-date";
import { sendErrorMessage } from "@/lib/domain/send-error";

/**
 * Link of a row: a greeting opens its page in the year of the birthday, and a
 * summary opens Cumpleaños on its week or month. Returns `null` when the row
 * lacks the data for its link.
 *
 * @param row - The attempt.
 * @returns The link text and its path, or `null`.
 * @see SPEC 11, "Links"
 */
function historyLink(row: HistoryRow): { label: string; href: string } | null {
  if (row.type === "manual" || row.type === "daily") {
    if (row.clientId === null || row.targetDate === null) return null;
    const back = { view: "day" as const, date: row.targetDate };
    return {
      label: "Ver felicitación",
      href: buildGreetingHref(
        row.clientId,
        Number(row.targetDate.slice(0, 4)),
        back,
      ),
    };
  }
  if (row.periodStart === null) return null;
  return row.type === "weekly"
    ? {
        label: "Ver semana",
        href: buildBirthdaysHref({ view: "week", date: row.periodStart }),
      }
    : {
        label: "Ver mes",
        href: buildBirthdaysHref({ view: "month", date: row.periodStart }),
      };
}

/**
 * The "Enviado" / "Fallido" badge.
 *
 * @param props.status - The result of the attempt.
 */
function ResultBadge({ status }: { status: HistoryRow["status"] }) {
  return status === "sent" ? (
    <Badge variant="secondary">Enviado</Badge>
  ) : (
    <Badge variant="destructive">Fallido</Badge>
  );
}

/**
 * The content of a row: its title, with the detail below it when there is one.
 *
 * @param props.row - The attempt.
 */
function Subject({ row }: { row: HistoryRow }) {
  const { title, detail } = historySubject(row);
  return (
    <div className="flex flex-col">
      <span className="font-medium">{title}</span>
      {detail && (
        <span className="text-sm text-muted-foreground">{detail}</span>
      )}
    </div>
  );
}

/**
 * The cause of a failed attempt, in Spanish. Nothing is shown for a sent one.
 *
 * @param props.row - The attempt.
 */
function FailureCause({ row }: { row: HistoryRow }) {
  if (row.status === "sent") return null;
  return (
    <span className="text-sm text-muted-foreground">
      {sendErrorMessage(row.error)}
    </span>
  );
}

/**
 * Desktop table of the attempts on the current page.
 *
 * @param props.rows - The attempts of the current page, newest first.
 */
export function HistoryTable({ rows }: { rows: HistoryRow[] }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha de envío</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Contenido</TableHead>
            <TableHead>Destinatario</TableHead>
            <TableHead>Resultado</TableHead>
            <TableHead>
              <span className="sr-only">Enlace</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const link = historyLink(row);
            return (
              <TableRow key={row.id}>
                <TableCell>{formatMexicoDateTime(row.sentAt)}</TableCell>
                <TableCell>{emailTypeLabel(row.type)}</TableCell>
                <TableCell>
                  <Subject row={row} />
                </TableCell>
                <TableCell>{row.recipient}</TableCell>
                <TableCell>
                  <div className="flex flex-col items-start gap-1">
                    <ResultBadge status={row.status} />
                    <FailureCause row={row} />
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  {link && (
                    <Link href={link.href} className="text-sm underline">
                      {link.label}
                    </Link>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * Phone version of Historial: one card per attempt, stacked, so nothing
 * scrolls sideways.
 *
 * @param props.rows - The attempts of the current page, newest first.
 */
export function HistoryCards({ rows }: { rows: HistoryRow[] }) {
  return (
    <ul className="flex flex-col gap-2 md:hidden">
      {rows.map((row) => {
        const link = historyLink(row);
        return (
          <li key={row.id}>
            <Card>
              <CardContent className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">
                    {formatMexicoDateTime(row.sentAt)}
                  </span>
                  <ResultBadge status={row.status} />
                </div>
                <Subject row={row} />
                <p className="text-sm text-muted-foreground">
                  {emailTypeLabel(row.type)} · {row.recipient}
                </p>
                <FailureCause row={row} />
                {link && (
                  <Link href={link.href} className="text-sm underline">
                    {link.label}
                  </Link>
                )}
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
