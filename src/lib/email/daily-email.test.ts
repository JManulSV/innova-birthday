/**
 * Tests for the daily greeting email (SPEC 13, step 3). Clients are invented;
 * no real data.
 */
import { describe, expect, it } from "vitest";

import {
  buildDailyEmail,
  type DailyClient,
  type DailyFailure,
  uniqueFileNames,
} from "./daily-email";

const TODAY = "2026-12-31";

const ANA: DailyClient = {
  fullName: "María López",
  internalCompany: "Empresa interna 01",
  clientCompany: "Empresa cliente 03",
  email: "maria@example.com",
  phone: "33 1234 5678",
  targetDate: "2027-01-01",
  url: "http://localhost:3000/clients/abc/greeting?year=2027",
};

const LUIS: DailyClient = {
  fullName: "Juan Pérez",
  internalCompany: "Empresa interna 02",
  clientCompany: null,
  email: null,
  phone: null,
  targetDate: "2027-01-02",
  url: "http://localhost:3000/clients/def/greeting?year=2027",
};

const FAILED: DailyFailure = {
  ...LUIS,
  reason:
    "No hay una plantilla activa para este cliente en su empresa interna.",
};

describe("buildDailyEmail", () => {
  it("builds the subject with the run date, for a run with images", () => {
    const email = buildDailyEmail({
      today: TODAY,
      greetings: [ANA],
      failures: [],
      part: 1,
      parts: 1,
    });
    expect(email.subject).toBe(
      "Felicitaciones de cumpleaños · Jueves 31 de diciembre de 2026",
    );
  });

  it("writes the intro, each client, and the failures with their reason", () => {
    const email = buildDailyEmail({
      today: TODAY,
      greetings: [ANA],
      failures: [FAILED],
      part: 1,
      parts: 1,
    });
    expect(email.text).toBe(
      [
        "Felicitaciones de cumpleaños listas para reenviar. Las imágenes van adjuntas.",
        "",
        "Cliente: María López",
        "Cumpleaños: Viernes 1 de enero de 2027",
        "Empresa interna: Empresa interna 01",
        "Empresa cliente: Empresa cliente 03",
        "Correo: maria@example.com",
        "Teléfono: 33 1234 5678",
        "Ver en InnovaBirthday: http://localhost:3000/clients/abc/greeting?year=2027",
        "",
        "No se pudieron generar:",
        "",
        "Cliente: Juan Pérez",
        "Cumpleaños: Sábado 2 de enero de 2027",
        "Empresa interna: Empresa interna 02",
        "Motivo: No hay una plantilla activa para este cliente en su empresa interna.",
        "Ver en InnovaBirthday: http://localhost:3000/clients/def/greeting?year=2027",
      ].join("\n"),
    );
  });

  it("uses the no-images subject and intro when no image was made", () => {
    const email = buildDailyEmail({
      today: TODAY,
      greetings: [],
      failures: [FAILED],
      part: 1,
      parts: 1,
    });
    expect(email.subject).toBe(
      "Felicitaciones con errores · Jueves 31 de diciembre de 2026",
    );
    expect(
      email.text.startsWith("No se pudo generar ninguna felicitación.\n\n"),
    ).toBe(true);
    expect(email.text).not.toContain("No se pudieron generar:");
    expect(email.text).toContain("Motivo: No hay una plantilla");
  });

  it("numbers the subject when there are several parts", () => {
    const email = buildDailyEmail({
      today: TODAY,
      greetings: [ANA],
      failures: [],
      part: 2,
      parts: 3,
    });
    expect(email.subject).toBe(
      "Felicitaciones de cumpleaños · Jueves 31 de diciembre de 2026 (2 de 3)",
    );
  });

  it("puts the failures in the first part only", () => {
    const second = buildDailyEmail({
      today: TODAY,
      greetings: [LUIS],
      failures: [FAILED],
      part: 2,
      parts: 2,
    });
    expect(second.text).not.toContain("No se pudieron generar:");
    expect(second.text).not.toContain("Motivo:");

    const first = buildDailyEmail({
      today: TODAY,
      greetings: [ANA],
      failures: [FAILED],
      part: 1,
      parts: 2,
    });
    expect(first.text).toContain("Motivo: No hay una plantilla");
  });

  it("leaves out the lines without a value, with no empty lines", () => {
    const email = buildDailyEmail({
      today: TODAY,
      greetings: [LUIS],
      failures: [],
      part: 1,
      parts: 1,
    });
    expect(email.text).not.toContain("Empresa cliente:");
    expect(email.text).not.toContain("Correo:");
    expect(email.text).not.toContain("Teléfono:");
    expect(email.text).not.toMatch(/\n\n\n/);
    expect(email.html).not.toContain("Correo:");
  });

  it("escapes a name with < and & in the HTML, and keeps it in the text", () => {
    const tricky: DailyClient = { ...ANA, fullName: "Ana <Ruiz> & Co" };
    const email = buildDailyEmail({
      today: TODAY,
      greetings: [tricky],
      failures: [],
      part: 1,
      parts: 1,
    });
    expect(email.html).toContain("Cliente: Ana &lt;Ruiz&gt; &amp; Co");
    expect(email.html).not.toContain("<Ruiz>");
    expect(email.text).toContain("Cliente: Ana <Ruiz> & Co");
  });

  it("makes the link clickable in the HTML", () => {
    const email = buildDailyEmail({
      today: TODAY,
      greetings: [ANA],
      failures: [],
      part: 1,
      parts: 1,
    });
    expect(email.html).toContain(
      `<a href="http://localhost:3000/clients/abc/greeting?year=2027">`,
    );
  });
});

describe("uniqueFileNames", () => {
  it("keeps names that are not repeated", () => {
    expect(
      uniqueFileNames(["felicitacion-ana.jpg", "felicitacion-luis.jpg"]),
    ).toEqual(["felicitacion-ana.jpg", "felicitacion-luis.jpg"]);
  });

  it("adds -2 and -3 to repeated names, before the extension", () => {
    expect(
      uniqueFileNames([
        "felicitacion-ana.jpg",
        "felicitacion-ana.jpg",
        "felicitacion-ana.jpg",
      ]),
    ).toEqual([
      "felicitacion-ana.jpg",
      "felicitacion-ana-2.jpg",
      "felicitacion-ana-3.jpg",
    ]);
  });

  it("does not reuse a name already taken by a repeated one", () => {
    expect(uniqueFileNames(["a.jpg", "a.jpg", "a-2.jpg"])).toEqual([
      "a.jpg",
      "a-2.jpg",
      "a-2-2.jpg",
    ]);
  });
});
