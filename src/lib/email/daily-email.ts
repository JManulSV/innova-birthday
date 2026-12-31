/**
 * Builds the daily greeting email (E2, SPEC 13): the subject, the HTML and the
 * text of one email, with the greetings that were made and the failures that
 * were not. Pure: it returns strings, and the sending is done by `resend.ts`.
 * Every value is escaped before it goes into the HTML, and a line without a
 * value is left out.
 *
 * @see SPEC 13, "Email"
 * @see docs/emails.md (E2)
 */
import { periodTitle } from "@/lib/domain/birthday-labels";

import { detailLines, type GreetingEmailData } from "./greeting-email";
import { escapeHtml } from "./html";

/** One client of the daily email: the same data as the manual greeting. */
export type DailyClient = GreetingEmailData;

/** A client whose greeting could not be made, with the reason in Spanish. */
export type DailyFailure = DailyClient & { reason: string };

/** The three parts of the email: subject, HTML body and plain text body. */
export type DailyEmail = { subject: string; html: string; text: string };

/** Intro line when at least one image is attached. */
const INTRO =
  "Felicitaciones de cumpleaños listas para reenviar. Las imágenes van adjuntas.";

/** Intro line when no image could be made. */
const NO_IMAGES_INTRO = "No se pudo generar ninguna felicitación.";

/** Heading of the list of failures, shown only when images are attached. */
const FAILURES_HEADING = "No se pudieron generar:";

/**
 * Builds the subject, HTML and text of one part of the daily email.
 * With several parts, the subject ends in "(1 de 2)", and the failures go in
 * the first part only.
 *
 * @param input.today - The run date, `YYYY-MM-DD`, in Mexico time.
 * @param input.greetings - The clients whose image is attached in this part.
 * @param input.failures - The clients whose image could not be made.
 * @param input.part - Number of this part, from 1.
 * @param input.parts - Total number of parts.
 * @returns The subject, the HTML body and the text body.
 * @example
 * buildDailyEmail({ today: "2026-12-31", greetings: [], failures, part: 1, parts: 1 }).subject
 * // "Felicitaciones con errores · Jueves 31 de diciembre de 2026"
 * @see SPEC 13, "Email"
 */
export function buildDailyEmail(input: {
  today: string;
  greetings: DailyClient[];
  failures: DailyFailure[];
  part: number;
  parts: number;
}): DailyEmail {
  const hasImages = input.greetings.length > 0;
  const failures = input.part === 1 ? input.failures : [];
  const date = periodTitle("day", { from: input.today, to: input.today });

  const subject = [
    hasImages ? "Felicitaciones de cumpleaños" : "Felicitaciones con errores",
    `· ${date}`,
    input.parts > 1 ? `(${input.part} de ${input.parts})` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const paragraphs = [
    hasImages ? INTRO : NO_IMAGES_INTRO,
    ...input.greetings.map((client) => textBlock(client)),
  ];
  if (failures.length > 0 && hasImages) paragraphs.push(FAILURES_HEADING);
  paragraphs.push(
    ...failures.map((failure) => textBlock(failure, failure.reason)),
  );

  return {
    subject,
    text: paragraphs.join("\n\n"),
    html: paragraphs.map(htmlBlock).join("\n"),
  };
}

/**
 * Builds one client's lines in text: the detail lines, the reason when there
 * is one, and the link to the client in the system.
 *
 * @param client - The client data.
 * @param reason - The reason the greeting could not be made, if it failed.
 * @returns The lines of the client, separated by line breaks.
 */
function textBlock(client: DailyClient, reason?: string): string {
  return [
    ...detailLines(client).map(([label, value]) => `${label}: ${value}`),
    ...(reason ? [`Motivo: ${reason}`] : []),
    `Ver en InnovaBirthday: ${client.url}`,
  ].join("\n");
}

/**
 * Turns one text paragraph into HTML, with each line escaped and the link
 * made clickable. The intro and the heading are plain paragraphs; a client
 * block is recognized by its link line.
 *
 * @param paragraph - A paragraph built by {@link textBlock} or a plain line.
 * @returns The HTML paragraph.
 */
function htmlBlock(paragraph: string): string {
  const lines = paragraph.split("\n").map((line) => {
    if (!line.startsWith("Ver en InnovaBirthday: ")) return escapeHtml(line);
    const url = line.slice("Ver en InnovaBirthday: ".length);
    return `Ver en InnovaBirthday: <a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`;
  });
  return `<p>${lines.join("<br>")}</p>`;
}

/**
 * Names the attached images. Repeated names get `-2`, `-3`, and so on before
 * the extension, so no two attachments of one email share a name.
 *
 * @param names - File names as `greetingFileName` builds them.
 * @returns The same names in order, made unique.
 * @example
 * uniqueFileNames(["felicitacion-ana.jpg", "felicitacion-ana.jpg"])
 * // ["felicitacion-ana.jpg", "felicitacion-ana-2.jpg"]
 */
export function uniqueFileNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const base = dot === -1 ? name : name.slice(0, dot);
    const extension = dot === -1 ? "" : name.slice(dot);

    let candidate = name;
    for (let n = 2; used.has(candidate); n++) {
      candidate = `${base}-${n}${extension}`;
    }
    used.add(candidate);
    return candidate;
  });
}
