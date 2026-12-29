/**
 * Tests for the shared birthday list (SPEC 10, step 3).
 */
import { describe, expect, it } from "vitest";

import {
  buildBirthdayDays,
  type BirthdayClient,
  type BirthdayTemplate,
} from "./birthday-days";
import type { GreetingSend } from "./greeting-sends";
import { DEFAULT_TEMPLATE_CONFIG } from "./template-config";

const PERIOD = { from: "2026-12-28", to: "2027-01-03" };

/**
 * Builds a client with the defaults of the tests.
 *
 * @param overrides - The fields that differ from the defaults.
 * @returns The client.
 */
function client(overrides: Partial<BirthdayClient>): BirthdayClient {
  return {
    id: "client-1",
    full_name: "Cliente 01",
    birth_date: "1990-01-02",
    gender: "female",
    internal_company_id: "company-1",
    internal_company: { name: "Empresa interna 01" },
    client_company: { name: "Empresa cliente 01" },
    ...overrides,
  };
}

/**
 * Builds a send of the default client's birthday.
 *
 * @param overrides - The fields that differ from the defaults.
 * @returns The send.
 */
function send(overrides: Partial<GreetingSend>): GreetingSend {
  return {
    clientId: "client-1",
    targetDate: "2027-01-02",
    status: "sent",
    recipient: "destinatario@example.com",
    sentAt: "2026-12-28T15:00:00.000Z",
    ...overrides,
  };
}

const TEMPLATE: BirthdayTemplate = {
  internal_company_id: "company-1",
  audience: "universal",
  config: DEFAULT_TEMPLATE_CONFIG,
};

/**
 * Builds the list for one client and returns its only entry.
 *
 * @param data - The client, templates and sends that differ from the defaults.
 * @returns The entry of the client.
 */
function entryFor(data: {
  client?: Partial<BirthdayClient>;
  templates?: BirthdayTemplate[];
  sends?: GreetingSend[];
}) {
  const days = buildBirthdayDays({
    clients: [client(data.client ?? {})],
    period: PERIOD,
    templates: data.templates ?? [TEMPLATE],
    sends: data.sends ?? [],
  });
  return days[0].clients[0];
}

describe("buildBirthdayDays", () => {
  it("lists only the days with birthdays, in date order", () => {
    const days = buildBirthdayDays({
      clients: [
        client({ id: "a", birth_date: "1990-01-02" }),
        client({ id: "b", birth_date: "1985-12-30" }),
        client({ id: "c", birth_date: "1979-01-02" }),
        client({ id: "outside", birth_date: "1990-01-04" }),
      ],
      period: PERIOD,
      templates: [TEMPLATE],
      sends: [],
    });

    expect(
      days.map((day) => [day.date, day.clients.map(({ id }) => id)]),
    ).toEqual([
      ["2026-12-30", ["b"]],
      ["2027-01-02", ["a", "c"]],
    ]);
  });

  it("returns an empty list when the period has no birthdays", () => {
    expect(
      buildBirthdayDays({
        clients: [],
        period: PERIOD,
        templates: [],
        sends: [],
      }),
    ).toEqual([]);
  });

  it("shows the names of the client and its companies", () => {
    expect(entryFor({})).toEqual({
      id: "client-1",
      fullName: "Cliente 01",
      internalCompany: "Empresa interna 01",
      clientCompany: "Empresa cliente 01",
      send: null,
      warning: null,
    });
  });

  it("accepts a client without client company", () => {
    expect(
      entryFor({ client: { client_company: null } }).clientCompany,
    ).toBeNull();
  });

  it("shows the send status of that birthday only", () => {
    expect(entryFor({ sends: [send({})] }).send).toBe("sent");
    expect(entryFor({ sends: [send({ status: "failed" })] }).send).toBe(
      "failed",
    );
    expect(
      entryFor({ sends: [send({ targetDate: "2026-01-02" })] }).send,
    ).toBeNull();
    expect(
      entryFor({ sends: [send({ clientId: "client-2" })] }).send,
    ).toBeNull();
  });

  it("warns when the client's own company has no template", () => {
    const otherCompany = { ...TEMPLATE, internal_company_id: "company-2" };
    expect(entryFor({ templates: [otherCompany] }).warning).toBe("no-template");
  });

  it("warns when the template has no texts", () => {
    expect(
      entryFor({ templates: [{ ...TEMPLATE, config: null }] }).warning,
    ).toBe("no-texts");
  });
});
