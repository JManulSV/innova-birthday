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
import { getClient } from "@/lib/db/clients";
import { greetingErrorMessage } from "@/lib/domain/greeting-error";
import { greetingYear, todayInMexico } from "@/lib/domain/mexico-date";
import { IMAGE_HEIGHT, IMAGE_WIDTH } from "@/lib/domain/template-config";
import { prepareGreeting } from "@/lib/greetings";
import { parseCompanyParam } from "@/lib/list-params";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Felicitación · InnovaBirthday",
};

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
            className="h-auto w-full max-w-3xl rounded-lg border"
          />
          <a
            href={`${imageHref}&download=1`}
            className={buttonVariants({ className: "w-fit" })}
          >
            Descargar
          </a>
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
