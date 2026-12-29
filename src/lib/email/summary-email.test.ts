/**
 * Tests for the summary emails (SPEC 10, step 5). The names are made up.
 */
import { describe, expect, it } from "vitest";

import type { BirthdayDay, BirthdayEntry } from "@/lib/domain/birthday-days";
import { getPeriod } from "@/lib/domain/birthday-period";
import { breakdownByWeek } from "@/lib/domain/monthly-breakdown";

import {
  buildMonthlySummaryEmail,
  buildWeeklySummaryEmail,
} from "./summary-email";

const WEEK = getPeriod("week", "2027-01-04");
const JANUARY = getPeriod("month", "2027-01-01");
const URL = "http://localhost:3000/birthdays?view=week&date=2027-01-04";

/**
 * Builds a birthday with the defaults of the tests.
 *
 * @param overrides - The fields that differ from the defaults.
 * @returns The birthday.
 */
function entry(overrides: Partial<BirthdayEntry>): BirthdayEntry {
  return {
    id: "client-1",
    fullName: "María López",
    internalCompany: "Empresa interna 01",
    clientCompany: null,
    send: null,
    warning: null,
    ...overrides,
  };
}

const DAYS: BirthdayDay[] = [
  {
    date: "2027-01-05",
    clients: [
      entry({ clientCompany: "Empresa cliente 03", send: "sent" }),
      entry({
        fullName: "Juan Pérez",
        internalCompany: "Empresa interna 02",
        warning: "no-template",
      }),
    ],
  },
  { date: "2027-01-09", clients: [entry({ fullName: "Ana Ruiz" })] },
];

/**
 * Builds the weekly summary of a single birthday on January 5.
 *
 * @param overrides - The fields of the birthday that differ from the defaults.
 * @returns The email.
 */
function weeklyOf(overrides: Partial<BirthdayEntry>) {
  const days = [{ date: "2027-01-05", clients: [entry(overrides)] }];
  return buildWeeklySummaryEmail({ period: WEEK, days, url: URL });
}

describe("buildWeeklySummaryEmail", () => {
  const email = buildWeeklySummaryEmail({ period: WEEK, days: DAYS, url: URL });

  it("names the week in the subject", () => {
    expect(email.subject).toBe(
      "Resumen semanal de cumpleaños · Del 4 al 10 de enero de 2027",
    );
  });

  it("writes the text as in the spec, with and without client company", () => {
    expect(email.text).toBe(
      [
        "3 cumpleaños esta semana.",
        "",
        "Martes 5 de enero",
        "- María López · Empresa interna 01 · Empresa cliente 03 · Enviada",
        "- Juan Pérez · Empresa interna 02 · Sin plantilla",
        "",
        "Sábado 9 de enero",
        "- Ana Ruiz · Empresa interna 01",
        "",
        `Ver en InnovaBirthday: ${URL}`,
      ].join("\n"),
    );
  });

  it("writes one HTML row per birthday, with an empty cell for what is missing", () => {
    expect(email.html).toContain(
      "<tr><td>Martes 5 de enero</td><td>María López</td><td>Empresa interna 01</td><td>Empresa cliente 03</td><td>Enviada</td></tr>",
    );
    expect(email.html).toContain(
      "<tr><td>Sábado 9 de enero</td><td>Ana Ruiz</td><td>Empresa interna 01</td><td></td><td></td></tr>",
    );
  });

  it.each<[string, Partial<BirthdayEntry>]>([
    ["Enviada", { send: "sent" }],
    ["Envío fallido", { send: "failed" }],
    ["Sin plantilla", { warning: "no-template" }],
    ["Sin textos", { warning: "no-texts" }],
  ])("shows the notice %s", (notice, overrides) => {
    const { html, text } = weeklyOf(overrides);
    expect(text).toContain(`Empresa interna 01 · ${notice}\n`);
    expect(html).toContain(`<td>${notice}</td>`);
  });

  it("shows both notices when a sent greeting can no longer be made", () => {
    const { html, text } = weeklyOf({ send: "sent", warning: "no-texts" });
    expect(text).toContain("Empresa interna 01 · Enviada · Sin textos");
    expect(html).toContain("<td>Enviada, Sin textos</td>");
  });

  it("escapes < and & in the HTML, and keeps them as written in the text", () => {
    const { html, text } = weeklyOf({
      fullName: "Ana <b>Ruiz</b> & Co",
      internalCompany: "A & B",
      clientCompany: "<Socios>",
    });
    expect(html).toContain("<td>Ana &lt;b&gt;Ruiz&lt;/b&gt; &amp; Co</td>");
    expect(html).toContain("<td>A &amp; B</td><td>&lt;Socios&gt;</td>");
    expect(html).toContain("view=week&amp;date=2027-01-04");
    expect(text).toContain("- Ana <b>Ruiz</b> & Co · A & B · <Socios>");
  });
});

describe("buildMonthlySummaryEmail", () => {
  const email = buildMonthlySummaryEmail({
    period: JANUARY,
    breakdown: breakdownByWeek(DAYS, JANUARY),
    url: URL,
  });

  it("names the month in the subject", () => {
    expect(email.subject).toBe("Resumen mensual de cumpleaños · Enero de 2027");
  });

  it("writes the text as in the spec, with the weeks that have no birthdays", () => {
    expect(email.text).toBe(
      [
        "3 cumpleaños este mes.",
        "",
        "Del 1 al 3 de enero: 0",
        "",
        "Del 4 al 10 de enero: 3",
        "Empresa interna 01: 2",
        "- María López · Martes 5 de enero",
        "- Ana Ruiz · Sábado 9 de enero",
        "Empresa interna 02: 1",
        "- Juan Pérez · Martes 5 de enero",
        "",
        "Del 11 al 17 de enero: 0",
        "",
        "Del 18 al 24 de enero: 0",
        "",
        "Del 25 al 31 de enero: 0",
        "",
        `Ver en InnovaBirthday: ${URL}`,
      ].join("\n"),
    );
  });

  it("starts each week of the table with its dates and total", () => {
    expect(email.html).toContain(
      [
        '<tr><th colspan="3" align="left">Del 4 al 10 de enero: 3</th></tr>',
        "<tr><td>Empresa interna 01</td><td>María López</td><td>Martes 5 de enero</td></tr>",
      ].join("\n"),
    );
    expect(email.html).toContain("Del 1 al 3 de enero: 0");
  });

  it("has no notices or client companies", () => {
    for (const body of [email.html, email.text]) {
      expect(body).not.toContain("Enviada");
      expect(body).not.toContain("Sin plantilla");
      expect(body).not.toContain("Empresa cliente");
    }
  });

  it("escapes < and & in the HTML", () => {
    const days = [
      {
        date: "2027-01-05",
        clients: [entry({ fullName: "Ana <Ruiz>", internalCompany: "A & B" })],
      },
    ];
    const { html } = buildMonthlySummaryEmail({
      period: JANUARY,
      breakdown: breakdownByWeek(days, JANUARY),
      url: URL,
    });
    expect(html).toContain("<td>A &amp; B</td><td>Ana &lt;Ruiz&gt;</td>");
  });
});
