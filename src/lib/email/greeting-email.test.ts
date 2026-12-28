/**
 * Tests for the greeting email content (SPEC 09, step 5).
 */
import { describe, expect, it } from "vitest";

import { buildGreetingEmail, type GreetingEmailData } from "./greeting-email";

const FULL: GreetingEmailData = {
  fullName: "María López",
  internalCompany: "Empresa interna 01",
  clientCompany: "Empresa cliente 03",
  email: "maria@example.com",
  phone: "33 1234 5678",
  targetDate: "2026-12-09",
  url: "http://localhost:3000/clients/abc/greeting?year=2026",
};

/** Data with only the required values: no client company, email or phone. */
const MINIMAL: GreetingEmailData = {
  ...FULL,
  clientCompany: null,
  email: null,
  phone: null,
};

describe("buildGreetingEmail", () => {
  it("builds the subject with the name and the birthday date", () => {
    expect(buildGreetingEmail(FULL).subject).toBe(
      "Felicitación de María López · Miércoles 9 de diciembre de 2026",
    );
  });

  it("writes every detail line of the text, in order", () => {
    expect(buildGreetingEmail(FULL).text).toBe(
      [
        "Felicitación de cumpleaños lista para reenviar. La imagen va adjunta.",
        "",
        "Cliente: María López",
        "Cumpleaños: Miércoles 9 de diciembre de 2026",
        "Empresa interna: Empresa interna 01",
        "Empresa cliente: Empresa cliente 03",
        "Correo: maria@example.com",
        "Teléfono: 33 1234 5678",
        "",
        "Ver en InnovaBirthday: http://localhost:3000/clients/abc/greeting?year=2026",
      ].join("\n"),
    );
  });

  it("leaves out the lines without a value, with no empty lines", () => {
    const { text, html } = buildGreetingEmail(MINIMAL);

    expect(text).not.toContain("Empresa cliente:");
    expect(text).not.toContain("Correo:");
    expect(text).not.toContain("Teléfono:");
    expect(text).not.toMatch(/\n\n\n/);
    expect(html).not.toContain("Empresa cliente:");
    expect(html).not.toContain("Correo:");
    expect(html).not.toContain("Teléfono:");
  });

  it("escapes < and & in the HTML, and keeps them as written in the text", () => {
    const data: GreetingEmailData = {
      ...FULL,
      fullName: "Ana <b>Ruiz</b> & Co",
      internalCompany: "Compañía & <Socios>",
    };
    const { html, text } = buildGreetingEmail(data);

    expect(html).toContain("Ana &lt;b&gt;Ruiz&lt;/b&gt; &amp; Co");
    expect(html).toContain("Compañía &amp; &lt;Socios&gt;");
    expect(html).not.toContain("<b>Ruiz</b>");
    expect(text).toContain("Cliente: Ana <b>Ruiz</b> & Co");
  });

  it("escapes quotes in the link", () => {
    const { html } = buildGreetingEmail({
      ...FULL,
      url: 'http://x.test/?a="1"',
    });
    expect(html).toContain('href="http://x.test/?a=&quot;1&quot;"');
  });

  it("says the target date, not the image date, for a February 29 birthday", () => {
    const { text } = buildGreetingEmail({ ...FULL, targetDate: "2027-02-28" });
    expect(text).toContain("Cumpleaños: Domingo 28 de febrero de 2027");
  });
});
