/**
 * Tests for `sendDueSummaries` (SPEC 10, step 7): each outcome, which ones
 * write a log row, that a failure does not stop the other summary, and the
 * idempotency key. The database and Resend are replaced by fakes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ env: { APP_URL: "http://localhost:3000" } }));
vi.mock("@/lib/db/supabase-admin", () => ({
  createSupabaseAdminClient: vi.fn(() => "service-role-client"),
}));
vi.mock("@/lib/db/clients", () => ({ listBirthdayClients: vi.fn() }));
vi.mock("@/lib/db/templates", () => ({ listAllActiveTemplates: vi.fn() }));
vi.mock("@/lib/db/settings", () => ({ getNotifyEmail: vi.fn() }));
vi.mock("@/lib/db/email-log", () => ({
  hasSentSummary: vi.fn(),
  insertEmailLog: vi.fn(),
  listGreetingSends: vi.fn(),
}));
vi.mock("@/lib/email/resend", () => ({
  isEmailConfigured: vi.fn(),
  sendEmail: vi.fn(),
}));

import { listBirthdayClients, type ClientRow } from "@/lib/db/clients";
import {
  hasSentSummary,
  insertEmailLog,
  listGreetingSends,
} from "@/lib/db/email-log";
import { getNotifyEmail } from "@/lib/db/settings";
import { listAllActiveTemplates } from "@/lib/db/templates";
import { isEmailConfigured, sendEmail } from "@/lib/email/resend";

import { sendDueSummaries } from "./summaries";

const RECIPIENT = "destinatario@example.com";
const NAME = "María López";

/** A Monday: only the weekly summary, of 2026-12-28 to 2027-01-03, is due. */
const MONDAY = "2026-12-28";
/** A Monday on day 1: the monthly and the weekly summary are due. */
const MONDAY_DAY_1 = "2027-02-01";

/**
 * A client row as `listBirthdayClients` returns it.
 *
 * @param birthDate - The birth date, `YYYY-MM-DD`.
 * @returns The client.
 */
function client(birthDate: string): ClientRow {
  return {
    id: "7d1b4c0e-2f7a-4b8e-9c3d-1a2b3c4d5e6f",
    full_name: NAME,
    email: "maria@example.com",
    phone: "33 1234 5678",
    birth_date: birthDate,
    birth_month: Number(birthDate.slice(5, 7)),
    gender: "female",
    internal_company_id: "11111111-1111-1111-1111-111111111111",
    client_company_id: null,
    notes: null,
    active: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    internal_company: { name: "Empresa interna 01" },
    client_company: null,
  };
}

/**
 * Returns everything written to the server log during a test.
 *
 * @returns The lines, joined.
 */
function serverLog(): string {
  return [
    ...vi.mocked(console.info).mock.calls,
    ...vi.mocked(console.error).mock.calls,
  ]
    .flat()
    .join("\n");
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(hasSentSummary).mockResolvedValue(false);
  vi.mocked(listBirthdayClients).mockResolvedValue([
    client("1990-01-02"),
    client("1985-02-03"),
  ]);
  vi.mocked(listAllActiveTemplates).mockResolvedValue([]);
  vi.mocked(listGreetingSends).mockResolvedValue([]);
  vi.mocked(getNotifyEmail).mockResolvedValue(RECIPIENT);
  vi.mocked(isEmailConfigured).mockReturnValue(true);
  vi.mocked(sendEmail).mockResolvedValue({ ok: true, providerId: "re_123" });
  vi.mocked(insertEmailLog).mockResolvedValue(undefined);
});

describe("sendDueSummaries outcomes", () => {
  it("sends the weekly summary and logs it as sent, with its period and no client", async () => {
    expect(await sendDueSummaries(MONDAY)).toEqual([
      { type: "weekly", periodStart: "2026-12-28", outcome: "sent" },
    ]);
    expect(insertEmailLog).toHaveBeenCalledExactlyOnceWith({
      type: "weekly",
      period_start: "2026-12-28",
      recipient: RECIPIENT,
      status: "sent",
      provider_id: "re_123",
      error: null,
    });

    const message = vi.mocked(sendEmail).mock.calls[0][0];
    expect(message.to).toBe(RECIPIENT);
    expect(message.attachments).toEqual([]);
    expect(message.subject).toContain("Resumen semanal");
    expect(message.text).toContain("1 cumpleaños esta semana.");
    expect(message.text).toContain(
      "http://localhost:3000/birthdays?view=week&date=2026-12-28",
    );
  });

  it("reads with the service role and asks for the months of the period", async () => {
    await sendDueSummaries(MONDAY);

    expect(listBirthdayClients).toHaveBeenCalledWith(
      { months: [12, 1] },
      "service-role-client",
    );
    expect(listAllActiveTemplates).toHaveBeenCalledWith("service-role-client");
    expect(listGreetingSends).toHaveBeenCalledWith(
      { from: "2026-12-28", to: "2027-01-03" },
      "service-role-client",
    );
    expect(getNotifyEmail).toHaveBeenCalledWith("service-role-client");
  });

  it("covers the full week when it is sent on Wednesday", async () => {
    expect(await sendDueSummaries("2026-12-30")).toEqual([
      { type: "weekly", periodStart: "2026-12-28", outcome: "sent" },
    ]);
  });

  it("does nothing when no summary is due", async () => {
    expect(await sendDueSummaries("2026-12-31")).toEqual([]);
    expect(hasSentSummary).not.toHaveBeenCalled();
  });

  it.each([
    ["already-sent", () => vi.mocked(hasSentSummary).mockResolvedValue(true)],
    [
      "no-birthdays",
      () =>
        vi
          .mocked(listBirthdayClients)
          .mockResolvedValue([client("1990-01-20")]),
    ],
    ["no-recipient", () => vi.mocked(getNotifyEmail).mockResolvedValue(null)],
    [
      "not-configured",
      () => vi.mocked(isEmailConfigured).mockReturnValue(false),
    ],
  ])("answers %s without sending or logging", async (outcome, arrange) => {
    arrange();

    const [result] = await sendDueSummaries(MONDAY);

    expect(result.outcome).toBe(outcome);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("answers no-birthdays before looking for the recipient", async () => {
    vi.mocked(listBirthdayClients).mockResolvedValue([]);
    vi.mocked(getNotifyEmail).mockResolvedValue(null);

    const [result] = await sendDueSummaries(MONDAY);
    expect(result.outcome).toBe("no-birthdays");
  });

  it("answers failed and logs the error when Resend refuses the email", async () => {
    const error = `validation_error: ${RECIPIENT} is not allowed`;
    vi.mocked(sendEmail).mockResolvedValue({ ok: false, error });

    const [result] = await sendDueSummaries(MONDAY);

    expect(result.outcome).toBe("failed");
    expect(insertEmailLog).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: "weekly",
        period_start: "2026-12-28",
        status: "failed",
        provider_id: null,
        error,
      }),
    );
  });

  it("answers already-sent when another delivery wrote the row first", async () => {
    vi.mocked(insertEmailLog).mockRejectedValue({ code: "23505" });
    const [result] = await sendDueSummaries(MONDAY);
    expect(result.outcome).toBe("already-sent");
  });

  it("answers not-logged when the email was sent but its row was not written", async () => {
    vi.mocked(insertEmailLog).mockRejectedValue({ code: "08006" });
    const [result] = await sendDueSummaries(MONDAY);
    expect(result.outcome).toBe("not-logged");
  });

  it("answers failed when neither the email nor its row went through", async () => {
    vi.mocked(sendEmail).mockResolvedValue({ ok: false, error: "x: y" });
    vi.mocked(insertEmailLog).mockRejectedValue({ code: "08006" });
    const [result] = await sendDueSummaries(MONDAY);
    expect(result.outcome).toBe("failed");
  });
});

describe("sendDueSummaries with two summaries", () => {
  it("sends the monthly and the weekly summary as two emails", async () => {
    expect(await sendDueSummaries(MONDAY_DAY_1)).toEqual([
      { type: "monthly", periodStart: "2027-02-01", outcome: "sent" },
      { type: "weekly", periodStart: "2027-02-01", outcome: "sent" },
    ]);

    const [monthly, weekly] = vi
      .mocked(sendEmail)
      .mock.calls.map(([message]) => message);
    expect(monthly.subject).toContain("Resumen mensual");
    expect(monthly.text).toContain("1 cumpleaños este mes.");
    expect(monthly.text).toContain("view=month&date=2027-02-01");
    expect(weekly.subject).toContain("Resumen semanal");
  });

  it("still sends the weekly summary when Resend refuses the monthly one", async () => {
    vi.mocked(sendEmail).mockResolvedValueOnce({ ok: false, error: "x: y" });

    const results = await sendDueSummaries(MONDAY_DAY_1);
    expect(results.map(({ outcome }) => outcome)).toEqual(["failed", "sent"]);
  });

  it("still sends the weekly summary after an unexpected error in the monthly one", async () => {
    vi.mocked(listBirthdayClients).mockRejectedValueOnce(new Error(NAME));

    const results = await sendDueSummaries(MONDAY_DAY_1);
    expect(results.map(({ outcome }) => outcome)).toEqual(["failed", "sent"]);
    expect(insertEmailLog).toHaveBeenCalledOnce();
  });
});

describe("sendDueSummaries idempotency key", () => {
  /** Sends the weekly summary and returns its idempotency key. */
  async function weeklyKey(): Promise<string> {
    vi.mocked(sendEmail).mockClear();
    await sendDueSummaries(MONDAY);
    return vi.mocked(sendEmail).mock.calls[0][1];
  }

  it("has the type, the period and the hash of the message", async () => {
    expect(await weeklyKey()).toMatch(/^weekly\/2026-12-28\/[0-9a-f]{64}$/);
  });

  it("is the same for the same message, and changes with the message", async () => {
    const first = await weeklyKey();
    expect(await weeklyKey()).toBe(first);

    vi.mocked(getNotifyEmail).mockResolvedValue("otro@example.com");
    expect(await weeklyKey()).not.toBe(first);
  });
});

describe("sendDueSummaries server log", () => {
  it("has the type, the period and the outcome, but no names or emails", async () => {
    vi.mocked(listBirthdayClients).mockRejectedValueOnce(new Error(NAME));
    vi.mocked(sendEmail).mockResolvedValue({
      ok: false,
      error: `validation_error: ${RECIPIENT} is not allowed`,
    });

    await sendDueSummaries(MONDAY_DAY_1);

    expect(serverLog()).toContain("Summary weekly 2027-02-01: failed");
    expect(serverLog()).toContain("validation_error");
    expect(serverLog()).not.toContain(NAME);
    expect(serverLog()).not.toContain("@");
  });
});
