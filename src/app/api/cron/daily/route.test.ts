/**
 * Tests for `GET /api/cron/daily` (SPEC 10, step 8): the secret, the status of
 * each outcome, and `?date=`. The summaries are replaced by a fake.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { env } = vi.hoisted(() => ({
  env: {} as { CRON_SECRET?: string; NODE_ENV?: string },
}));
vi.mock("@/lib/env", () => ({ env }));
vi.mock("@/lib/summaries", () => ({ sendDueSummaries: vi.fn() }));
vi.mock("@/lib/domain/mexico-date", () => ({
  todayInMexico: () => "2026-12-29",
}));

import { sendDueSummaries, type SummaryOutcome } from "@/lib/summaries";

import { GET } from "./route";

const SECRET = "test-secret-with-32-characters--";

/**
 * Calls the route.
 *
 * @param authorization - The `Authorization` header, or `null` to leave it out.
 * @param query - The query string, such as `?date=2027-01-01`.
 * @returns The answer.
 */
function call(authorization: string | null, query = ""): Promise<Response> {
  const headers = new Headers();
  if (authorization !== null) headers.set("authorization", authorization);
  return GET(
    new Request(`http://localhost:3000/api/cron/daily${query}`, { headers }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  env.CRON_SECRET = SECRET;
  env.NODE_ENV = "production";
  vi.mocked(sendDueSummaries).mockResolvedValue([]);
});

describe("GET /api/cron/daily authorization", () => {
  it.each([
    ["no header", null],
    ["a wrong secret", "Bearer wrong-secret-with-32-characters-"],
    ["the secret without Bearer", SECRET],
    ["an empty secret", "Bearer "],
  ])("answers 401 with no detail for %s", async (_case, authorization) => {
    const response = await call(authorization);

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(sendDueSummaries).not.toHaveBeenCalled();
  });

  it.each([["Bearer "], ["Bearer undefined"], [`Bearer ${SECRET}`]])(
    "answers 401 to %s when CRON_SECRET is not set",
    async (authorization) => {
      env.CRON_SECRET = undefined;

      expect((await call(authorization)).status).toBe(401);
      expect(sendDueSummaries).not.toHaveBeenCalled();
    },
  );
});

describe("GET /api/cron/daily answer", () => {
  it("answers 200 with an empty list when nothing is due", async () => {
    const response = await call(`Bearer ${SECRET}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
    expect(sendDueSummaries).toHaveBeenCalledWith("2026-12-29");
  });

  it.each<[SummaryOutcome, number]>([
    ["sent", 200],
    ["already-sent", 200],
    ["no-birthdays", 200],
    ["no-recipient", 500],
    ["not-configured", 500],
    ["failed", 500],
    ["not-logged", 500],
  ])("for the outcome %s answers %i", async (outcome, status) => {
    const results = [
      { type: "weekly" as const, periodStart: "2026-12-28", outcome },
    ];
    vi.mocked(sendDueSummaries).mockResolvedValue(results);

    const response = await call(`Bearer ${SECRET}`);

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual(results);
  });

  it("answers 500 when only one of two summaries failed", async () => {
    vi.mocked(sendDueSummaries).mockResolvedValue([
      { type: "monthly", periodStart: "2027-02-01", outcome: "failed" },
      { type: "weekly", periodStart: "2027-02-01", outcome: "sent" },
    ]);
    expect((await call(`Bearer ${SECRET}`)).status).toBe(500);
  });
});

describe("GET /api/cron/daily ?date=", () => {
  it("is ignored in a production build", async () => {
    await call(`Bearer ${SECRET}`, "?date=2027-01-01");
    expect(sendDueSummaries).toHaveBeenCalledWith("2026-12-29");
  });

  it("replaces today with next dev", async () => {
    env.NODE_ENV = "development";
    await call(`Bearer ${SECRET}`, "?date=2027-01-01");
    expect(sendDueSummaries).toHaveBeenCalledWith("2027-01-01");
  });

  it("answers 400 to a date that does not exist, with next dev", async () => {
    env.NODE_ENV = "development";
    const response = await call(`Bearer ${SECRET}`, "?date=2027-02-30");
    expect(response.status).toBe(400);
    expect(sendDueSummaries).not.toHaveBeenCalled();
  });
});
