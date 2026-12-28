/**
 * "Felicitación de Name" at `/clients/[id]/greeting`: the greeting image with a
 * download button, or the message that says why it cannot be made. An id that
 * is not a UUID, or that no client has, shows the not-found page.
 *
 * @see SPEC 07, "Greeting page"
 */
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { buttonVariants } from "@/components/ui/button";
import {
  buildBirthdaysHref,
  parseBirthdayYear,
  parseDate,
  parseView,
} from "@/lib/birthday-params";
import { getClient, type ClientRow } from "@/lib/db/clients";
import { listGreetingSends } from "@/lib/db/email-log";
import { getNotifyEmail } from "@/lib/db/settings";
import { birthdayToGreet } from "@/lib/domain/birthdays";
import { periodTitle } from "@/lib/domain/birthday-labels";
import { greetingErrorMessage } from "@/lib/domain/greeting-error";
import {
  formatMexicoDateTime,
  greetingYear,
  todayInMexico,
} from "@/lib/domain/mexico-date";
import { summarizeSends, type SendSummary } from "@/lib/domain/greeting-sends";
import { IMAGE_HEIGHT, IMAGE_WIDTH } from "@/lib/domain/template-config";
import { prepareGreeting } from "@/lib/greetings";
import { parseCompanyParam } from "@/lib/list-params";

import { SendGreeting } from "./_components/send-greeting";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Felicitación · InnovaBirthday",
};

/**
 * What the "Envío" section shows for one birthday (SPEC 09, "Screens").
 * `not-birthday` and `no-recipient` show a message and no send button.
 */
type SendSection =
  | { kind: "not-birthday" }
  | { kind: "no-recipient"; dateTitle: string }
  | {
      kind: "ready";
      dateTitle: string;
      recipient: string;
      last: SendSummary | null;
    };

/**
 * Loads the data of the "Envío" section: the birthday, the recipient of
 * Ajustes and the latest send of that birthday.
 *
 * @param client - The client, with the columns of `getClient`.
 * @param year - The year of the birthday shown on the page.
 * @returns The state of the section.
 * @throws The Supabase error when a query fails.
 */
async function loadSendSection(
  client: ClientRow,
  year: number,
): Promise<SendSection> {
  const targetDate = birthdayToGreet(client.birth_date, year);
  if (!targetDate) return { kind: "not-birthday" };

  const dateTitle = periodTitle("day", { from: targetDate, to: targetDate });
  const recipient = await getNotifyEmail();
  if (!recipient) return { kind: "no-recipient", dateTitle };

  const sends = await listGreetingSends({
    from: targetDate,
    to: targetDate,
    clientId: client.id,
  });
  return { kind: "ready", dateTitle, recipient, last: summarizeSends(sends) };
}

/**
 * Shows the greeting of one client, or why it cannot be made.
 *
 * @param props.params - The route params, as a promise (Next.js 16); `id` is the client UUID.
 * @param props.searchParams - `year`, the year of the birthday (the current year when missing or invalid). With a valid `view`, the link back to Cumpleaños keeps `view`, `date` and `internalCompany`.
 */
export default async function ClientGreetingPage(
  props: PageProps<"/clients/[id]/greeting">,
) {
  const { id } = await props.params;
  const validId = z.uuid().safeParse(id);
  if (!validId.success) notFound();

  const client = await getClient(validId.data);
  if (!client) notFound();

  const params = await props.searchParams;
  const year = parseBirthdayYear(params.year, greetingYear());
  // The link back exists only when the page was opened from Cumpleaños (a valid view).
  const view = parseView(params.view);
  const backHref = view
    ? buildBirthdaysHref({
        view,
        date: parseDate(params.date, todayInMexico()),
        internalCompany: parseCompanyParam(params.internalCompany),
      })
    : undefined;
  const prepared = await prepareGreeting(client, year);
  const imageHref = `/clients/${client.id}/greeting/image?year=${year}`;
  const section = prepared.ok ? await loadSendSection(client, year) : null;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">
        Felicitación de {client.full_name}
      </h1>

      {backHref && (
        <Link
          href={backHref}
          className={buttonVariants({ variant: "outline", className: "w-fit" })}
        >
          Volver a Cumpleaños
        </Link>
      )}

      {prepared.ok ? (
        <>
          <p className="text-sm text-muted-foreground">
            Plantilla: {prepared.template.name}
          </p>
          <Image
            src={imageHref}
            alt={`Felicitación de ${client.full_name}`}
            width={IMAGE_WIDTH}
            height={IMAGE_HEIGHT}
            unoptimized
            priority
            className="h-auto w-full max-w-3xl rounded-lg border"
          />
          <a
            href={`${imageHref}&download=1`}
            className={buttonVariants({ className: "w-fit" })}
          >
            Descargar
          </a>
          {section && (
            <SendSectionView
              clientId={client.id}
              year={year}
              section={section}
            />
          )}
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <p role="alert" className="text-destructive">
            {greetingErrorMessage(prepared.error)}
          </p>
          <div className="flex gap-2">
            {prepared.error === "no-texts" && prepared.templateId && (
              <Link
                href={`/templates/${prepared.templateId}/texts`}
                className={buttonVariants({ variant: "outline" })}
              >
                Configurar textos
              </Link>
            )}
            {prepared.error === "no-template" && (
              <Link
                href="/templates"
                className={buttonVariants({ variant: "outline" })}
              >
                Ir a Plantillas
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The "Envío" section below the image: the birthday, the recipient, the last
 * send and the send button when the greeting can be sent.
 *
 * @param props.clientId - Id of the client.
 * @param props.year - Year of the birthday shown on the page.
 * @param props.section - The state of the section, from `loadSendSection`.
 */
function SendSectionView({
  clientId,
  year,
  section,
}: {
  clientId: string;
  year: number;
  section: SendSection;
}) {
  return (
    <section className="flex flex-col gap-3 border-t pt-6">
      <h2 className="text-lg font-semibold">Envío</h2>

      {section.kind === "not-birthday" && (
        <p role="alert" className="text-destructive">
          Esa fecha no es un cumpleaños de este cliente.
        </p>
      )}

      {section.kind === "no-recipient" && (
        <>
          <p>Cumpleaños: {section.dateTitle}</p>
          <p role="alert" className="text-destructive">
            Falta el correo del destinatario.
          </p>
          <Link
            href="/settings"
            className={buttonVariants({
              variant: "outline",
              className: "w-fit",
            })}
          >
            Ir a Ajustes
          </Link>
        </>
      )}

      {section.kind === "ready" && (
        <>
          <p>Cumpleaños: {section.dateTitle}</p>
          <p>Destinatario: {section.recipient}</p>
          {section.last?.status === "sent" && (
            <p className="text-sm text-muted-foreground">
              Enviada el {formatMexicoDateTime(section.last.sentAt)} a{" "}
              {section.last.recipient}.
            </p>
          )}
          {section.last?.status === "failed" && (
            <p className="text-sm text-muted-foreground">
              El último intento falló el{" "}
              {formatMexicoDateTime(section.last.sentAt)}.
            </p>
          )}
          <SendGreeting clientId={clientId} year={year} last={section.last} />
        </>
      )}
    </section>
  );
}
