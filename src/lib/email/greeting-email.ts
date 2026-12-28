/**
 * Builds the greeting email (E1, SPEC 09): the subject, the HTML and the text
 * of the message. Pure: it returns strings, and the sending is done by
 * `resend.ts`. Every value is escaped before it goes into the HTML, and a line
 * without a value is left out.
 *
 * @see SPEC 09, "Email"
 * @see docs/emails.md (E1)
 */
import { periodTitle } from "@/lib/domain/birthday-labels";

/** What the greeting email says about one birthday. */
export type GreetingEmailData = {
  fullName: string;
  internalCompany: string;
  clientCompany: string | null;
  email: string | null;
  phone: string | null;
  /** The birthday sent, `YYYY-MM-DD` (BR-05 for February 29). */
  targetDate: string;
  /** Link to the greeting in the system. */
  url: string;
};

/** The three parts of the email: subject, HTML body and plain text body. */
export type GreetingEmail = { subject: string; html: string; text: string };

/** Intro line of the email, the same in HTML and in text. */
const INTRO =
  "Felicitación de cumpleaños lista para reenviar. La imagen va adjunta.";

/**
 * Escapes the characters that have a meaning in HTML, so a name with `<` or
 * `&` is shown as written.
 *
 * @param value - Raw text.
 * @returns The text, safe to put inside HTML.
 */
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Lists the detail lines of the email, leaving out the ones without a value.
 *
 * @param data - The greeting data.
 * @returns Pairs of label and value, in display order.
 */
function detailLines(data: GreetingEmailData): [string, string][] {
  const lines: [string, string | null][] = [
    ["Cliente", data.fullName],
    [
      "Cumpleaños",
      periodTitle("day", { from: data.targetDate, to: data.targetDate }),
    ],
    ["Empresa interna", data.internalCompany],
    ["Empresa cliente", data.clientCompany],
    ["Correo", data.email],
    ["Teléfono", data.phone],
  ];
  return lines.filter((line): line is [string, string] => line[1] !== null);
}

/**
 * Builds the subject, HTML and text of the greeting email.
 *
 * @param data - The greeting data of one birthday.
 * @returns The subject, the HTML body and the text body.
 * @example
 * buildGreetingEmail({ fullName: "María López", targetDate: "2026-12-09", ... }).subject
 * // "Felicitación de María López · Miércoles 9 de diciembre de 2026"
 */
export function buildGreetingEmail(data: GreetingEmailData): GreetingEmail {
  const date = periodTitle("day", {
    from: data.targetDate,
    to: data.targetDate,
  });
  const lines = detailLines(data);

  const subject = `Felicitación de ${data.fullName} · ${date}`;

  const text = [
    INTRO,
    "",
    ...lines.map(([label, value]) => `${label}: ${value}`),
    "",
    `Ver en InnovaBirthday: ${data.url}`,
  ].join("\n");

  const html = [
    `<p>${escapeHtml(INTRO)}</p>`,
    `<p>${lines.map(([label, value]) => `${label}: ${escapeHtml(value)}`).join("<br>")}</p>`,
    `<p>Ver en InnovaBirthday: <a href="${escapeHtml(data.url)}">${escapeHtml(data.url)}</a></p>`,
  ].join("\n");

  return { subject, html, text };
}
