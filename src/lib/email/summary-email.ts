/**
 * Builds the weekly and monthly summary emails (E3 and E4): the subject, the
 * HTML and the text. Pure: it returns strings, and the sending is done by
 * `resend.ts`. Every value is escaped before it goes into the HTML.
 *
 * @see BR-09, BR-10
 * @see SPEC 10, "Emails"
 * @see docs/emails.md (E3, E4)
 */
import type { BirthdayDay, BirthdayEntry } from "@/lib/domain/birthday-days";
import {
  dayHeading,
  periodTitle,
  shortWeekTitle,
} from "@/lib/domain/birthday-labels";
import type { BirthdayPeriod } from "@/lib/domain/birthday-period";
import type { MonthBreakdown, MonthWeek } from "@/lib/domain/monthly-breakdown";

import { escapeHtml } from "./html";

/** The three parts of a summary: subject, HTML body and plain text body. */
export type SummaryEmail = { subject: string; html: string; text: string };

/** Notices about the send of a greeting, with the words of the Cumpleaños list. */
const SEND_NOTICES = { sent: "Enviada", failed: "Envío fallido" } as const;

/** Notices about a greeting that cannot be made, with the same words too. */
const WARNING_NOTICES = {
  "no-template": "Sin plantilla",
  "no-texts": "Sin textos",
} as const;

/** Attributes of the tables. Email clients ignore style sheets, so they go inline. */
const TABLE_ATTRIBUTES =
  'border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse"';

/**
 * Builds the weekly summary: the birthdays by day, with their companies and notices.
 *
 * @param data.period - The full week, Monday to Sunday.
 * @param data.days - The days with birthdays of that week, in date order.
 * @param data.url - Link to that week in Cumpleaños.
 * @returns The subject, the HTML body and the text body.
 * @see BR-10
 */
export function buildWeeklySummaryEmail({
  period,
  days,
  url,
}: {
  period: BirthdayPeriod;
  days: BirthdayDay[];
  url: string;
}): SummaryEmail {
  const total = days.reduce((sum, day) => sum + day.clients.length, 0);
  const intro = `${total} cumpleaños esta semana.`;

  const dayBlocks = days.map((day) =>
    [dayHeading(day.date), ...day.clients.map(weeklyTextLine)].join("\n"),
  );
  const rows = days.flatMap((day) =>
    day.clients.map((client) =>
      tableRow([
        dayHeading(day.date),
        client.fullName,
        client.internalCompany,
        client.clientCompany ?? "",
        noticesOf(client).join(", "),
      ]),
    ),
  );

  return {
    subject: `Resumen semanal de cumpleaños · ${periodTitle("week", period)}`,
    text: [intro, ...dayBlocks, textLink(url)].join("\n\n"),
    html: htmlBody({
      intro,
      columns: [
        "Fecha",
        "Cliente",
        "Empresa interna",
        "Empresa cliente",
        "Avisos",
      ],
      rows,
      url,
    }),
  };
}

/**
 * Builds the monthly summary: the total, and each week by internal company.
 *
 * @param data.period - The full month.
 * @param data.breakdown - The birthdays of that month, by week and company.
 * @param data.url - Link to that month in Cumpleaños.
 * @returns The subject, the HTML body and the text body.
 * @see BR-09
 */
export function buildMonthlySummaryEmail({
  period,
  breakdown,
  url,
}: {
  period: BirthdayPeriod;
  breakdown: MonthBreakdown;
  url: string;
}): SummaryEmail {
  const intro = `${breakdown.total} cumpleaños este mes.`;

  return {
    subject: `Resumen mensual de cumpleaños · ${periodTitle("month", period)}`,
    text: [intro, ...breakdown.weeks.map(monthlyTextBlock), textLink(url)].join(
      "\n\n",
    ),
    html: htmlBody({
      intro,
      columns: ["Empresa interna", "Cliente", "Fecha"],
      rows: breakdown.weeks.flatMap(monthlyTableRows),
      url,
    }),
  };
}

/**
 * Lists the notices of a birthday, in the order of the Cumpleaños list.
 *
 * @param client - The birthday.
 * @returns The Spanish notices, or an empty list.
 */
function noticesOf(client: BirthdayEntry): string[] {
  const notices: string[] = [];
  if (client.send) notices.push(SEND_NOTICES[client.send]);
  if (client.warning) notices.push(WARNING_NOTICES[client.warning]);
  return notices;
}

/**
 * Writes one birthday of the weekly text, leaving out what it does not have.
 *
 * @param client - The birthday.
 * @returns The line, such as "- Ana Ruiz · Empresa interna 01 · Enviada".
 */
function weeklyTextLine(client: BirthdayEntry): string {
  const companies = client.clientCompany
    ? [client.internalCompany, client.clientCompany]
    : [client.internalCompany];
  return `- ${[client.fullName, ...companies, ...noticesOf(client)].join(" · ")}`;
}

/**
 * Writes one week of the monthly text: its total, then each company.
 *
 * @param week - The week.
 * @returns The lines of the week. A week with no birthdays has only the first one.
 */
function monthlyTextBlock(week: MonthWeek): string {
  return [
    `${shortWeekTitle(week.period)}: ${week.total}`,
    ...week.companies.flatMap(({ name, clients }) => [
      `${name}: ${clients.length}`,
      ...clients.map(
        ({ fullName, date }) => `- ${fullName} · ${dayHeading(date)}`,
      ),
    ]),
  ].join("\n");
}

/**
 * Writes one week of the monthly table: a row with its total, then one row per client.
 *
 * @param week - The week.
 * @returns The HTML rows.
 */
function monthlyTableRows(week: MonthWeek): string[] {
  const title = `${shortWeekTitle(week.period)}: ${week.total}`;
  return [
    `<tr><th colspan="3" align="left">${escapeHtml(title)}</th></tr>`,
    ...week.companies.flatMap(({ name, clients }) =>
      clients.map(({ fullName, date }) =>
        tableRow([name, fullName, dayHeading(date)]),
      ),
    ),
  ];
}

/**
 * Writes a table row, with every value escaped.
 *
 * @param values - The raw text of each cell.
 * @returns The HTML row.
 */
function tableRow(values: string[]): string {
  return `<tr>${values.map((value) => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`;
}

/**
 * Writes the last line of the text version.
 *
 * @param url - Link to the period in Cumpleaños.
 * @returns The line with the link.
 */
function textLink(url: string): string {
  return `Ver en InnovaBirthday: ${url}`;
}

/**
 * Writes the HTML body shared by both summaries: intro, table and link.
 *
 * @param content.intro - Raw text of the first line.
 * @param content.columns - Raw titles of the columns.
 * @param content.rows - Rows already written as HTML, with their values escaped.
 * @param content.url - Link to the period in Cumpleaños.
 * @returns The HTML body.
 */
function htmlBody(content: {
  intro: string;
  columns: string[];
  rows: string[];
  url: string;
}): string {
  const header = content.columns
    .map((title) => `<th align="left">${escapeHtml(title)}</th>`)
    .join("");
  const url = escapeHtml(content.url);

  return [
    `<p>${escapeHtml(content.intro)}</p>`,
    `<table ${TABLE_ATTRIBUTES}>`,
    `<thead><tr>${header}</tr></thead>`,
    `<tbody>`,
    ...content.rows,
    `</tbody>`,
    `</table>`,
    `<p>Ver en InnovaBirthday: <a href="${url}">${url}</a></p>`,
  ].join("\n");
}
