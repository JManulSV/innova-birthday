/**
 * Tests for `sendGreeting` (SPEC 09, step 6): each result, which steps write a
 * log row, and the idempotency key. Session, database, image and Resend are
 * replaced by fakes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/env", () => ({
  env: { APP_URL: "http://localhost:3000" },
}));
vi.mock("@/lib/db/clients", () => ({ getClient: vi.fn() }));
vi.mock("@/lib/db/settings", () => ({ getNotifyEmail: vi.fn() }));
vi.mock("@/lib/db/email-log", () => ({
  listGreetingSends: vi.fn(),
  insertEmailLog: vi.fn(),
}));
vi.mock("@/lib/greetings", () => ({ generateGreeting: vi.fn() }));
vi.mock("@/lib/email/resend", () => ({
  isEmailConfigured: vi.fn(),
  sendEmail: vi.fn(),
}));

import { requireUser } from "@/lib/auth";
import { getClient, type ClientRow } from "@/lib/db/clients";
import { insertEmailLog, listGreetingSends } from "@/lib/db/email-log";
import { getNotifyEmail } from "@/lib/db/settings";
import { isEmailConfigured, sendEmail } from "@/lib/email/resend";
import { generateGreeting } from "@/lib/greetings";
import type { GreetingSend } from "@/lib/domain/greeting-sends";
import { sendGreeting } from "./actions";

const CLIENT_ID = "7d1b4c0e-2f7a-4b8e-9c3d-1a2b3c4d5e6f";
const RECIPIENT = "destinatario@example.com";
const IMAGE = Buffer.from("jpg-bytes");

/**
 * A client row as `getClient` returns it. Born on January 2, 1990 unless
 * `birthDate` says otherwise.
 *
 * @param overrides - The fields that differ from the defaults.
 * @returns The client.
 */
function client(overrides: Partial<ClientRow> = {}): ClientRow {
  return {
    id: CLIENT_ID,
    full_name: "María López",
    email: "maria@example.com",
    phone: "33 1234 5678",
    birth_date: "1990-01-02",
    birth_month: 1,
    gender: "female",
    internal_company_id: "11111111-1111-1111-1111-111111111111",
    client_company_id: null,
    notes: null,
    active: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    internal_company: { name: "Empresa interna 01" },
    client_company: null,
    ...overrides,
  };
}

/**
 * A send of the client's birthday, with the defaults of the tests.
 *
 * @param overrides - The fields that differ from the defaults.
 * @returns The send.
 */
function previousSend(overrides: Partial<GreetingSend>): GreetingSend {
  return {
    clientId: CLIENT_ID,
    targetDate: "2027-01-02",
    status: "sent",
    recipient: RECIPIENT,
    sentAt: "2026-12-24T15:15:00.000Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "user-1" } as Awaited<
    ReturnType<typeof requireUser>
  >);
  vi.mocked(getClient).mockResolvedValue(client());
  vi.mocked(getNotifyEmail).mockResolvedValue(RECIPIENT);
  vi.mocked(isEmailConfigured).mockReturnValue(true);
  vi.mocked(listGreetingSends).mockResolvedValue([]);
  vi.mocked(generateGreeting).mockResolvedValue({ ok: true, image: IMAGE });
  vi.mocked(sendEmail).mockResolvedValue({ ok: true, providerId: "re_123" });
  vi.mocked(insertEmailLog).mockResolvedValue(undefined);
});

describe("sendGreeting results", () => {
  it("sends the email, logs it as sent and returns the recipient", async () => {
    const result = await sendGreeting(CLIENT_ID, 2027, false);

    expect(result).toEqual({ ok: true, recipient: RECIPIENT });
    expect(sendEmail).toHaveBeenCalledOnce();
    expect(insertEmailLog).toHaveBeenCalledWith({
      type: "manual",
      client_id: CLIENT_ID,
      target_date: "2027-01-02",
      recipient: RECIPIENT,
      status: "sent",
      provider_id: "re_123",
      error: null,
    });
  });

  it("sends the image attached with the name of the download", async () => {
    await sendGreeting(CLIENT_ID, 2027, false);

    const message = vi.mocked(sendEmail).mock.calls[0][0];
    expect(message.to).toBe(RECIPIENT);
    expect(message.attachments).toEqual([
      { filename: "felicitacion-maria-lopez.jpg", content: IMAGE },
    ]);
    expect(message.subject).toBe(
      "Felicitación de María López · Sábado 2 de enero de 2027",
    );
  });

  it("returns already-sent, without sending or logging, when a send exists and there is no confirmation", async () => {
    vi.mocked(listGreetingSends).mockResolvedValue([previousSend({})]);

    const result = await sendGreeting(CLIENT_ID, 2027, false);

    expect(result).toEqual({
      ok: false,
      reason: "already-sent",
      sentAt: "2026-12-24T15:15:00.000Z",
      recipient: RECIPIENT,
    });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("sends again and logs a second row when the resend is confirmed", async () => {
    vi.mocked(listGreetingSends).mockResolvedValue([previousSend({})]);

    const result = await sendGreeting(CLIENT_ID, 2027, true);

    expect(result).toEqual({ ok: true, recipient: RECIPIENT });
    expect(sendEmail).toHaveBeenCalledOnce();
    expect(insertEmailLog).toHaveBeenCalledOnce();
  });

  it("does not block a send when the only earlier attempt failed", async () => {
    vi.mocked(listGreetingSends).mockResolvedValue([
      previousSend({ status: "failed" }),
    ]);

    expect(await sendGreeting(CLIENT_ID, 2027, false)).toEqual({
      ok: true,
      recipient: RECIPIENT,
    });
  });

  it("logs a failed attempt and shows the message without technical detail", async () => {
    vi.mocked(sendEmail).mockResolvedValue({
      ok: false,
      error: "validation_error: the recipient is not allowed",
    });

    const result = await sendGreeting(CLIENT_ID, 2027, false);

    expect(result).toEqual({
      ok: false,
      reason: "error",
      message: "No se pudo enviar la felicitación. Vuelve a intentarlo.",
    });
    expect(insertEmailLog).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        provider_id: null,
        error: "validation_error: the recipient is not allowed",
      }),
    );
  });

  it("returns not-logged when the email was sent but the row could not be written", async () => {
    vi.mocked(insertEmailLog).mockRejectedValue(
      Object.assign(new Error("database down"), { code: "08006" }),
    );

    const result = await sendGreeting(CLIENT_ID, 2027, false);

    expect(result).toEqual({
      ok: false,
      reason: "error",
      message:
        "La felicitación se envió, pero no se pudo guardar en el historial. No la envíes otra vez.",
    });
  });

  it("returns the message of the greeting error and sends nothing", async () => {
    vi.mocked(generateGreeting).mockResolvedValue({
      ok: false,
      error: "no-template",
    });

    const result = await sendGreeting(CLIENT_ID, 2027, false);

    expect(result).toEqual({
      ok: false,
      reason: "error",
      message:
        "No hay una plantilla activa para este cliente en su empresa interna.",
    });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("asks for the recipient when there is none, and sends nothing", async () => {
    vi.mocked(getNotifyEmail).mockResolvedValue(null);

    expect(await sendGreeting(CLIENT_ID, 2027, false)).toEqual({
      ok: false,
      reason: "error",
      message: "Falta el correo del destinatario.",
    });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("says sending is not configured and writes no row", async () => {
    vi.mocked(isEmailConfigured).mockReturnValue(false);

    expect(await sendGreeting(CLIENT_ID, 2027, false)).toEqual({
      ok: false,
      reason: "error",
      message: "El envío de correos todavía no está configurado.",
    });
    expect(sendEmail).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("refuses a year in which the client has no birthday, and sends nothing (forged request)", async () => {
    const result = await sendGreeting(CLIENT_ID, 1990, false);

    expect(result).toEqual({
      ok: false,
      reason: "error",
      message: "Esa fecha no es un cumpleaños de este cliente.",
    });
    expect(generateGreeting).not.toHaveBeenCalled();
    expect(insertEmailLog).not.toHaveBeenCalled();
  });

  it("returns not-found for an id that is not a UUID or a client that does not exist", async () => {
    const notFound = {
      ok: false,
      reason: "error",
      message: "No se encontró el cliente.",
    };

    expect(await sendGreeting("no-es-uuid", 2027, false)).toEqual(notFound);

    vi.mocked(getClient).mockResolvedValue(null);
    expect(await sendGreeting(CLIENT_ID, 2027, false)).toEqual(notFound);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("rejects without a session, and sends nothing", async () => {
    vi.mocked(requireUser).mockRejectedValue(new Error("redirect to /login"));

    await expect(sendGreeting(CLIENT_ID, 2027, false)).rejects.toThrow();
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("sendGreeting log rows", () => {
  it("logs the birthday of the year sent, from Cumpleaños or Clientes", async () => {
    await sendGreeting(CLIENT_ID, 2027, false);
    expect(insertEmailLog).toHaveBeenLastCalledWith(
      expect.objectContaining({ target_date: "2027-01-02" }),
    );

    await sendGreeting(CLIENT_ID, 2026, false);
    expect(insertEmailLog).toHaveBeenLastCalledWith(
      expect.objectContaining({ target_date: "2026-01-02" }),
    );
  });

  it("logs February 29 as February 28 in a non-leap year", async () => {
    vi.mocked(getClient).mockResolvedValue(
      client({ birth_date: "1992-02-29", birth_month: 2 }),
    );

    await sendGreeting(CLIENT_ID, 2027, false);

    expect(insertEmailLog).toHaveBeenCalledWith(
      expect.objectContaining({ target_date: "2027-02-28" }),
    );
  });

  it("writes a row only at the final steps, after a successful or failed send", async () => {
    await sendGreeting(CLIENT_ID, 2027, false);
    expect(insertEmailLog).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendEmail).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(insertEmailLog).mock.invocationCallOrder[0],
    );
  });
});

describe("sendGreeting idempotency key", () => {
  it("gives two simultaneous sends of the same greeting the same key", async () => {
    await Promise.all([
      sendGreeting(CLIENT_ID, 2027, false),
      sendGreeting(CLIENT_ID, 2027, false),
    ]);

    const [first, second] = vi
      .mocked(sendEmail)
      .mock.calls.map((call) => call[1]);
    expect(first).toBe(second);
    expect(first).toMatch(
      new RegExp(`^manual/${CLIENT_ID}/2027-01-02/0/[0-9a-f]{64}$`),
    );
  });

  it("changes the key after a confirmed resend (the sent count grows)", async () => {
    await sendGreeting(CLIENT_ID, 2027, false);
    vi.mocked(listGreetingSends).mockResolvedValue([previousSend({})]);
    await sendGreeting(CLIENT_ID, 2027, true);

    const keys = vi.mocked(sendEmail).mock.calls.map((call) => call[1]);
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[1]).toContain(`/2027-01-02/1/`);
  });

  it("changes the key when the message changes (a corrected name)", async () => {
    await sendGreeting(CLIENT_ID, 2027, false);
    vi.mocked(getClient).mockResolvedValue(
      client({ full_name: "María López Ruiz" }),
    );
    await sendGreeting(CLIENT_ID, 2027, false);

    const [first, second] = vi
      .mocked(sendEmail)
      .mock.calls.map((call) => call[1]);
    expect(first).not.toBe(second);
  });
});
