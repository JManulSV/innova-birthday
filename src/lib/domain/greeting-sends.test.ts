/**
 * Tests for the greeting send summaries (SPEC 09, step 4). Covers BR-07.
 */
import { describe, expect, it } from "vitest";

import {
  birthdayKey,
  type GreetingSend,
  summarizeByBirthday,
  summarizeSends,
} from "./greeting-sends";

const CLIENT = "11111111-1111-1111-1111-111111111111";
const OTHER_CLIENT = "22222222-2222-2222-2222-222222222222";
const RECIPIENT = "destinatario@example.com";

/**
 * Builds a send with the defaults of the tests, changing only what matters.
 *
 * @param overrides - The fields that differ from the defaults.
 * @returns The send.
 */
function send(overrides: Partial<GreetingSend>): GreetingSend {
  return {
    clientId: CLIENT,
    targetDate: "2027-01-02",
    status: "sent",
    recipient: RECIPIENT,
    sentAt: "2026-12-24T15:15:00.000Z",
    ...overrides,
  };
}

describe("summarizeSends", () => {
  it("shows the success when a later resend failed (BR-07)", () => {
    const ok = send({ sentAt: "2026-12-24T15:15:00.000Z" });
    const failed = send({
      status: "failed",
      sentAt: "2026-12-24T16:00:00.000Z",
    });

    expect(summarizeSends([ok, failed])).toEqual({
      status: "sent",
      recipient: RECIPIENT,
      sentAt: "2026-12-24T15:15:00.000Z",
      sentCount: 1,
    });
  });

  it("shows the latest failure when every attempt failed", () => {
    const first = send({
      status: "failed",
      sentAt: "2026-12-24T15:00:00.000Z",
    });
    const last = send({
      status: "failed",
      sentAt: "2026-12-24T17:00:00.000Z",
    });

    expect(summarizeSends([first, last])).toEqual({
      status: "failed",
      recipient: RECIPIENT,
      sentAt: "2026-12-24T17:00:00.000Z",
      sentCount: 0,
    });
  });

  it("returns null when there are no sends", () => {
    expect(summarizeSends([])).toBeNull();
  });

  it("shows the latest success and counts every success", () => {
    const older = send({ sentAt: "2026-12-24T15:00:00.000Z" });
    const newer = send({
      recipient: "otro@example.com",
      sentAt: "2026-12-24T18:00:00.000Z",
    });

    expect(summarizeSends([newer, older])).toEqual({
      status: "sent",
      recipient: "otro@example.com",
      sentAt: "2026-12-24T18:00:00.000Z",
      sentCount: 2,
    });
  });

  it("compares instants, not text, when the offsets differ", () => {
    // 10:00 at -06:00 is 16:00 UTC, later than 15:00 UTC written as text.
    const local = send({ sentAt: "2026-12-24T10:00:00-06:00" });
    const utc = send({ sentAt: "2026-12-24T15:30:00Z" });

    expect(summarizeSends([utc, local])?.sentAt).toBe(
      "2026-12-24T10:00:00-06:00",
    );
  });
});

describe("summarizeByBirthday", () => {
  it("keeps two years of the same client apart", () => {
    const sends = [
      send({ targetDate: "2026-12-24", sentAt: "2026-12-24T15:00:00.000Z" }),
      send({
        targetDate: "2027-01-02",
        status: "failed",
        sentAt: "2026-12-24T16:00:00.000Z",
      }),
    ];

    const summaries = summarizeByBirthday(sends);

    expect(summaries.get(birthdayKey(CLIENT, "2026-12-24"))?.status).toBe(
      "sent",
    );
    expect(summaries.get(birthdayKey(CLIENT, "2027-01-02"))?.status).toBe(
      "failed",
    );
    expect(summaries.size).toBe(2);
  });

  it("summarizes each client's birthday separately and omits birthdays without sends", () => {
    const sends = [
      send({ clientId: CLIENT }),
      send({ clientId: OTHER_CLIENT, status: "failed" }),
    ];

    const summaries = summarizeByBirthday(sends);

    expect(summaries.get(birthdayKey(CLIENT, "2027-01-02"))?.sentCount).toBe(1);
    expect(
      summaries.get(birthdayKey(OTHER_CLIENT, "2027-01-02"))?.sentCount,
    ).toBe(0);
    expect(summaries.get(birthdayKey(CLIENT, "2027-03-01"))).toBeUndefined();
  });

  it("returns an empty map when there are no sends", () => {
    expect(summarizeByBirthday([]).size).toBe(0);
  });
});
