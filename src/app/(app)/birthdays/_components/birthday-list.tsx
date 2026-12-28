/**
 * The day blocks of the Cumpleaños screen: one block per day with birthdays,
 * each client with its companies, its send badge ("Enviada" or "Envío fallido",
 * SPEC 09) and, when the greeting cannot be made, a badge saying why. Server
 * component; the page passes the rows ready to show.
 *
 * @see SPEC 08, "Screen"
 * @see SPEC 09, "Screens"
 */
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  buildGreetingHref,
  type BirthdayLinkParams,
} from "@/lib/birthday-params";
import { dayHeading } from "@/lib/domain/birthday-labels";

/** One client as the list shows it. */
export type ListedClient = {
  id: string;
  fullName: string;
  internalCompany: string;
  clientCompany: string | null;
  /** Status of the latest send of this birthday, or `null` when never sent. */
  send: "sent" | "failed" | null;
  warning: "no-template" | "no-texts" | null;
};

/** One day of the list, with the clients whose birthday is that day. */
export type ListedDay = { date: string; clients: ListedClient[] };

/** Spanish labels of the badges that show the send status (SPEC 09). */
const SEND_LABELS = {
  sent: "Enviada",
  failed: "Envío fallido",
} as const;

/** Spanish labels of the badges that explain why a greeting cannot be made. */
const WARNING_LABELS = {
  "no-template": "Sin plantilla",
  "no-texts": "Sin textos",
} as const;

/**
 * Renders the count and the day blocks, or the empty message when there are none.
 *
 * @param props.days - The days with birthdays, in date order.
 * @param props.today - Today in Mexico, as `YYYY-MM-DD`; its block gets the "Hoy" badge.
 * @param props.emptyMessage - Text shown when `days` is empty.
 * @param props.back - The screen state to return to from each greeting.
 */
export function BirthdayList({
  days,
  today,
  emptyMessage,
  back,
}: {
  days: ListedDay[];
  today: string;
  emptyMessage: string;
  back: BirthdayLinkParams;
}) {
  const total = days.reduce((sum, day) => sum + day.clients.length, 0);
  if (total === 0) {
    return <p className="text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">{total} cumpleaños</p>
      {days.map((day) => {
        const isToday = day.date === today;
        return (
          <section
            key={day.date}
            className={`flex flex-col gap-3 rounded-lg border p-4 ${isToday ? "border-primary" : ""}`}
          >
            <header className="flex items-center gap-2">
              <h2 className="font-semibold">{dayHeading(day.date)}</h2>
              {isToday && <Badge>Hoy</Badge>}
            </header>
            <ul className="flex flex-col gap-2">
              {day.clients.map((client) => (
                <li
                  key={client.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">{client.fullName}</span>
                    <span className="text-sm text-muted-foreground">
                      {client.internalCompany}
                      {client.clientCompany ? ` · ${client.clientCompany}` : ""}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {client.send === "sent" && (
                      <Badge variant="secondary">{SEND_LABELS.sent}</Badge>
                    )}
                    {client.send === "failed" && (
                      <Badge variant="destructive">{SEND_LABELS.failed}</Badge>
                    )}
                    {client.warning && (
                      <Badge variant="destructive">
                        {WARNING_LABELS[client.warning]}
                      </Badge>
                    )}
                    <Link
                      href={buildGreetingHref(
                        client.id,
                        Number(day.date.slice(0, 4)),
                        back,
                      )}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      Ver felicitación
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
