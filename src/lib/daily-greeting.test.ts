/**
 * Tests for `sendDailyGreeting` (SPEC 13, step 5): each outcome, each row of
 * the log table, the two idempotency keys and a unique violation. The database,
 * the image maker and Resend are replaced by fakes. Clients are invented.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ env: { APP_URL: "http://localhost:3000" } }));
vi.mock("@/lib/db/supabase-admin", () => ({
  createSupabaseAdminClient: vi.fn(() => "service-role-client"),
}));
vi.mock("@/lib/db/clients", () => ({ listBirthdayClients: vi.fn() }));
vi.mock("@/lib/db/holidays", () => ({ listHolidays: vi.fn() }));
vi.mock("@/lib/db/settings", () => ({ getNotifyEmail: vi.fn() }));
vi.mock("@/lib/db/email-log", () => ({
  insertEmailLog: vi.fn(),
  listGreetingSends: vi.fn(),
}));
vi.mock("@/lib/email/resend", () => ({
  isEmailConfigured: vi.fn(),
  sendEmail: vi.fn(),
}));
vi.mock("@/lib/greetings", () => ({ generateGreeting: vi.fn() }));

import { listBirthdayClients, type ClientRow } from "@/lib/db/clients";
import { insertEmailLog, listGreetingSends } from "@/lib/db/email-log";
import { listHolidays } from "@/lib/db/holidays";
import { getNotifyEmail } from "@/lib/db/settings";
import { isEmailConfigured, sendEmail } from "@/lib/email/resend";
import { generateGreeting } from "@/lib/greetings";

import { sendDailyGreeting } from "./daily-greeting";

const RECIPIENT = "destinatario@example.com";
/** A Thursday, a business day, with no holiday after it. */
const THURSDAY = "2026-12-31";
/** A run at 15:05 in Mexico (21:05 UTC; Mexico has no daylight saving). */
const AFTERNOON = new Date("2026-12-31T21:05:00Z");

/**
 * A client row born on December 31, so the only covered birthday is 2026-12-31.
 *
 * @param id - Id of the client.
 * @param fullName - Name of the client.
 * @returns The client, as `listBirthdayClients` returns it.
 */
function client(id: string, fullName: string): ClientRow {
  return {
    id,
    full_name: fullName,
    email: "persona@example.com",
    phone: "33 1234 5678",
    birth_date: "1990-12-31",
    birth_month: 12,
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

const ANA = client("c1000000-0000-4000-8000-000000000001", "Ana Ruiz");
const LUIS = client("c2000000-0000-4000-8000-000000000002", "Luis Soto");

/**
 * Sets the fakes for one run: a business day, one client pending, a recipient
 * and a configured sender. Each test changes what it needs.
 */
function arrange(clients: ClientRow[] = [ANA]): void {
  vi.mocked(listHolidays).mockResolvedValue([]);
  vi.mocked(listBirthdayClients).mockResolvedValue(clients);
  vi.mocked(listGreetingSends).mockResolvedValue([]);
  vi.mocked(getNotifyEmail).mockResolvedValue(RECIPIENT);
  vi.mocked(isEmailConfigured).mockReturnValue(true);
  vi.mocked(generateGreeting).mockResolvedValue({
    ok: true,
    image: Buffer.from("imagen-de-prueba"),
  });
  vi.mocked(sendEmail).mockResolvedValue({ ok: true, providerId: "re_1" });
  vi.mocked(insertEmailLog).mockResolvedValue(undefined);
}

/**
 * Returns the rows written to `email_log`, in order.
 *
 * @returns The rows of every insert.
 */
function writtenRows(): unknown[] {
  return vi.mocked(insertEmailLog).mock.calls.map(([row]) => row);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(AFTERNOON);
  arrange();
});

describe("sendDailyGreeting: outcomes before sending", () => {
  it("covers the weekend that follows a Friday", async () => {
    await sendDailyGreeting("2026-12-11");

    expect(listGreetingSends).toHaveBeenCalledWith(
      { from: "2026-12-11", to: "2026-12-13" },
      "service-role-client",
    );
  });

  it("stops with not-business-day on a Saturday, with no send and no row", async () => {
    const result = await sendDailyGreeting("2026-12-12");

    expect(result).toEqual({
      date: "2026-12-12",
      outcome: "not-business-day",
      greetings: 0,
      failures: 0,
    });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("stops with not-business-day on a holiday", async () => {
    vi.mocked(listHolidays).mockResolvedValue([
      { date: THURSDAY, name: "Prueba", kind: "company" },
    ]);

    const result = await sendDailyGreeting(THURSDAY);

    expect(result.outcome).toBe("not-business-day");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("stops with nothing-pending when the birthday already has a successful send", async () => {
    vi.mocked(listGreetingSends).mockResolvedValue([
      {
        clientId: ANA.id,
        targetDate: THURSDAY,
        status: "sent",
        recipient: RECIPIENT,
        sentAt: "2026-12-31T17:00:00Z",
      },
    ]);

    const result = await sendDailyGreeting(THURSDAY);

    expect(result.outcome).toBe("nothing-pending");
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("stops with no-recipient when Ajustes has no address, with no row", async () => {
    vi.mocked(getNotifyEmail).mockResolvedValue(null);

    const result = await sendDailyGreeting(THURSDAY);

    expect(result.outcome).toBe("no-recipient");
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("stops with not-configured without an API key, with no row", async () => {
    vi.mocked(isEmailConfigured).mockReturnValue(false);

    const result = await sendDailyGreeting(THURSDAY);

    expect(result.outcome).toBe("not-configured");
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });
});

describe("sendDailyGreeting: one email with the images", () => {
  it("sends the image and writes a sent row, with the key without the hour", async () => {
    const result = await sendDailyGreeting(THURSDAY);

    expect(result).toEqual({
      date: THURSDAY,
      outcome: "sent",
      greetings: 1,
      failures: 0,
    });

    const [message, key] = vi.mocked(sendEmail).mock.calls[0];
    expect(message.to).toBe(RECIPIENT);
    expect(message.attachments).toEqual([
      {
        filename: "felicitacion-ana-ruiz.jpg",
        content: Buffer.from("imagen-de-prueba"),
      },
    ]);
    expect(key).toMatch(/^daily\/2026-12-31\/[0-9a-f]{64}$/);

    expect(writtenRows()).toEqual([
      {
        type: "daily",
        client_id: ANA.id,
        target_date: THURSDAY,
        recipient: RECIPIENT,
        status: "sent",
        provider_id: "re_1",
        error: null,
      },
    ]);
  });

  it("generates the image with the year of the target date", async () => {
    await sendDailyGreeting(THURSDAY);

    expect(generateGreeting).toHaveBeenCalledWith(
      ANA,
      2026,
      "service-role-client",
    );
  });
});

describe("sendDailyGreeting: images that could not be made", () => {
  beforeEach(() => {
    vi.mocked(generateGreeting).mockResolvedValue({
      ok: false,
      error: "no-template",
    });
  });

  it("sends an email without attachments, with the key that has the hour", async () => {
    const result = await sendDailyGreeting(THURSDAY);

    expect(result).toEqual({
      date: THURSDAY,
      outcome: "sent",
      greetings: 0,
      failures: 1,
    });

    const [message, key] = vi.mocked(sendEmail).mock.calls[0];
    expect(message.attachments).toEqual([]);
    expect(message.subject).toContain("Felicitaciones con errores");
    expect(message.text).toContain(
      "Motivo: No hay una plantilla activa para este cliente en su empresa interna.",
    );
    expect(key).toMatch(/^daily\/2026-12-31\/15\/[0-9a-f]{64}$/);
  });

  it("writes a failed row with the greeting_error code", async () => {
    await sendDailyGreeting(THURSDAY);

    expect(writtenRows()).toEqual([
      {
        type: "daily",
        client_id: ANA.id,
        target_date: THURSDAY,
        recipient: RECIPIENT,
        status: "failed",
        provider_id: null,
        error: "greeting_error: no-template",
      },
    ]);
  });

  it("keeps a client apart when the image maker throws, and sends the others", async () => {
    vi.mocked(listBirthdayClients).mockResolvedValue([ANA, LUIS]);
    vi.mocked(generateGreeting)
      .mockRejectedValueOnce(new Error("Storage down, with a name"))
      .mockResolvedValueOnce({ ok: true, image: Buffer.from("luis") });

    const result = await sendDailyGreeting(THURSDAY);

    expect(result).toEqual({
      date: THURSDAY,
      outcome: "sent",
      greetings: 1,
      failures: 1,
    });
    expect(writtenRows()).toEqual([
      expect.objectContaining({
        client_id: LUIS.id,
        status: "sent",
      }),
      expect.objectContaining({
        client_id: ANA.id,
        status: "failed",
        error: "greeting_error: unexpected",
      }),
    ]);
  });
});

describe("sendDailyGreeting: Resend refuses the email", () => {
  it("gives failed and writes failed rows with Resend's error", async () => {
    vi.mocked(sendEmail).mockResolvedValue({
      ok: false,
      error: "validation_error: bad request",
    });

    const result = await sendDailyGreeting(THURSDAY);

    expect(result).toEqual({
      date: THURSDAY,
      outcome: "failed",
      greetings: 0,
      failures: 1,
    });
    expect(writtenRows()).toEqual([
      expect.objectContaining({
        status: "failed",
        provider_id: null,
        error: "validation_error: bad request",
      }),
    ]);
  });
});

describe("sendDailyGreeting: the log", () => {
  it("counts a unique violation as written, so the outcome stays sent", async () => {
    vi.mocked(insertEmailLog).mockRejectedValue({ code: "23505" });

    const result = await sendDailyGreeting(THURSDAY);

    expect(result.outcome).toBe("sent");
  });

  it("gives not-logged when a row of a sent email cannot be written", async () => {
    vi.mocked(insertEmailLog).mockRejectedValue({ code: "08006" });

    const result = await sendDailyGreeting(THURSDAY);

    expect(result.outcome).toBe("not-logged");
    expect(result.greetings).toBe(1);
  });

  it("does not log the message of a failed write, only its code", async () => {
    const errors: string[] = [];
    const spy = vi
      .spyOn(console, "error")
      .mockImplementation((...args: unknown[]) => {
        errors.push(args.map(String).join(" "));
      });
    vi.mocked(insertEmailLog).mockRejectedValue({
      code: "08006",
      message: `fila de ${ANA.full_name}`,
    });

    await sendDailyGreeting(THURSDAY);
    spy.mockRestore();

    expect(errors.join("\n")).not.toContain(ANA.full_name);
    expect(errors.join("\n")).toContain("08006");
  });
});
