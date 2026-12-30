/**
 * Tests for the Historial row labels and subjects (SPEC 11, step 2).
 */
import { describe, expect, it } from "vitest";
import {
  emailTypeLabel,
  historySubject,
  type HistoryRow,
} from "./history-entry";

/** A row with fake values; each test overrides what it needs. */
function row(overrides: Partial<HistoryRow>): HistoryRow {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    type: "manual",
    status: "sent",
    clientId: "00000000-0000-0000-0000-000000000002",
    clientName: "Cliente de prueba 01",
    targetDate: "2027-01-05",
    periodStart: null,
    recipient: "destinatario@example.com",
    error: null,
    sentAt: "2027-01-05T15:00:00Z",
    ...overrides,
  };
}

describe("emailTypeLabel", () => {
  it("names each of the four types in Spanish", () => {
    expect(emailTypeLabel("manual")).toBe("Felicitación manual");
    expect(emailTypeLabel("daily")).toBe("Felicitación diaria");
    expect(emailTypeLabel("weekly")).toBe("Resumen semanal");
    expect(emailTypeLabel("monthly")).toBe("Resumen mensual");
  });
});

describe("historySubject", () => {
  it("names the client and the birthday of a manual greeting", () => {
    expect(historySubject(row({ type: "manual" }))).toEqual({
      title: "Cliente de prueba 01",
      detail: "Cumpleaños: Martes 5 de enero de 2027",
    });
  });

  it("names the client and the birthday of a daily greeting", () => {
    expect(historySubject(row({ type: "daily" }))).toEqual({
      title: "Cliente de prueba 01",
      detail: "Cumpleaños: Martes 5 de enero de 2027",
    });
  });

  it("names the period of a weekly summary, across New Year", () => {
    expect(
      historySubject(
        row({
          type: "weekly",
          clientId: null,
          clientName: null,
          targetDate: null,
          periodStart: "2026-12-28",
        }),
      ),
    ).toEqual({
      title: "Del 28 de diciembre de 2026 al 3 de enero de 2027",
      detail: null,
    });
  });

  it("names the period of a weekly summary inside one month", () => {
    expect(
      historySubject(
        row({
          type: "weekly",
          clientId: null,
          clientName: null,
          targetDate: null,
          periodStart: "2027-01-11",
        }),
      ),
    ).toEqual({ title: "Del 11 al 17 de enero de 2027", detail: null });
  });

  it("names the month of a monthly summary", () => {
    expect(
      historySubject(
        row({
          type: "monthly",
          clientId: null,
          clientName: null,
          targetDate: null,
          periodStart: "2027-01-01",
        }),
      ),
    ).toEqual({ title: "Enero de 2027", detail: null });
  });

  it("gives an empty title when a summary has no period", () => {
    expect(
      historySubject(
        row({
          type: "monthly",
          clientId: null,
          clientName: null,
          targetDate: null,
        }),
      ),
    ).toEqual({ title: "", detail: null });
  });

  it("gives an empty title when a greeting has no client name", () => {
    expect(historySubject(row({ clientName: null }))).toEqual({
      title: "",
      detail: "Cumpleaños: Martes 5 de enero de 2027",
    });
  });

  it("gives no detail when a greeting has no birthday date", () => {
    expect(historySubject(row({ targetDate: null })).detail).toBeNull();
  });
});
