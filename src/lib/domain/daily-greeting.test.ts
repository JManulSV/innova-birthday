/**
 * Tests for the daily greeting's pending birthdays and size split (SPEC 13,
 * step 2). Clients and sends are invented; no real data.
 */
import { describe, expect, it } from "vitest";
import type { GreetingSend } from "./greeting-sends";
import { encodedSize, pendingBirthdays, splitBySize } from "./daily-greeting";

type Client = { id: string; birth_date: string };

const ANA: Client = { id: "c1", birth_date: "1990-01-02" };
const LUIS: Client = { id: "c2", birth_date: "1985-06-15" };

/** Builds a send row for a client and a target date. */
function send(
  clientId: string,
  targetDate: string,
  status: "sent" | "failed",
): GreetingSend {
  return {
    clientId,
    targetDate,
    status,
    recipient: "destino@example.com",
    sentAt: "2027-01-02T11:00:00.000Z",
  };
}

describe("pendingBirthdays", () => {
  it("includes a birthday on a covered date with no send", () => {
    const result = pendingBirthdays({
      clients: [ANA],
      covered: ["2027-01-02"],
      sends: [],
    });
    expect(result).toEqual([{ client: ANA, targetDate: "2027-01-02" }]);
  });

  it("skips a birthday that already has a successful send", () => {
    const result = pendingBirthdays({
      clients: [ANA],
      covered: ["2027-01-02"],
      sends: [send("c1", "2027-01-02", "sent")],
    });
    expect(result).toEqual([]);
  });

  it("includes a birthday whose only sends failed (BR-07)", () => {
    const result = pendingBirthdays({
      clients: [ANA],
      covered: ["2027-01-02"],
      sends: [send("c1", "2027-01-02", "failed")],
    });
    expect(result).toEqual([{ client: ANA, targetDate: "2027-01-02" }]);
  });

  it("covers dates of two years, each in its own year (BR-04)", () => {
    const newYearsEve: Client = { id: "c3", birth_date: "1990-12-31" };
    const result = pendingBirthdays({
      clients: [ANA, newYearsEve],
      covered: ["2026-12-31", "2027-01-01", "2027-01-02"],
      sends: [],
    });
    expect(result).toEqual([
      { client: newYearsEve, targetDate: "2026-12-31" },
      { client: ANA, targetDate: "2027-01-02" },
    ]);
  });

  it("greets a February 29 birthday on February 28 in a non-leap year (BR-05)", () => {
    const leap: Client = { id: "c4", birth_date: "1992-02-29" };
    const result = pendingBirthdays({
      clients: [leap],
      covered: ["2027-02-28"],
      sends: [],
    });
    expect(result).toEqual([{ client: leap, targetDate: "2027-02-28" }]);
  });

  it("does not include a birth date after the covered date", () => {
    const future: Client = { id: "c5", birth_date: "2027-01-05" };
    const result = pendingBirthdays({
      clients: [future],
      covered: ["2027-01-02"],
      sends: [],
    });
    expect(result).toEqual([]);
  });

  it("does not include someone born on the covered date itself", () => {
    const newborn: Client = { id: "c6", birth_date: "2026-12-31" };
    const result = pendingBirthdays({
      clients: [newborn],
      covered: ["2026-12-31"],
      sends: [],
    });
    expect(result).toEqual([]);
  });

  it("keeps the input order of the clients within a date", () => {
    const twin: Client = { id: "c7", birth_date: "1980-01-02" };
    const result = pendingBirthdays({
      clients: [twin, ANA],
      covered: ["2027-01-02"],
      sends: [],
    });
    expect(result.map((item) => item.client.id)).toEqual(["c7", "c1"]);
  });

  it("returns nothing when no covered date matches", () => {
    const result = pendingBirthdays({
      clients: [LUIS],
      covered: ["2027-01-02"],
      sends: [],
    });
    expect(result).toEqual([]);
  });
});

describe("encodedSize", () => {
  it("counts 4 characters for every started group of 3 bytes", () => {
    expect(encodedSize(0)).toBe(0);
    expect(encodedSize(1)).toBe(4);
    expect(encodedSize(3)).toBe(4);
    expect(encodedSize(4)).toBe(8);
  });
});

describe("splitBySize", () => {
  const size = (n: number) => n;

  it("returns no groups for no items", () => {
    expect(splitBySize([], size, 10)).toEqual([]);
  });

  it("keeps everything in one group when it fits the limit", () => {
    expect(splitBySize([3, 3, 3], size, 10)).toEqual([[3, 3, 3]]);
  });

  it("starts a new group at the limit, keeping the order", () => {
    expect(splitBySize([5, 5, 9], size, 10)).toEqual([[5, 5], [9]]);
  });

  it("puts an item heavier than the limit alone", () => {
    expect(splitBySize([4, 25, 4], size, 10)).toEqual([[4], [25], [4]]);
  });

  it("puts an oversized first item alone, without an empty group before it", () => {
    expect(splitBySize([25, 4], size, 10)).toEqual([[25], [4]]);
  });

  it("accepts a group that exactly reaches the limit", () => {
    expect(splitBySize([6, 4, 1], size, 10)).toEqual([[6, 4], [1]]);
  });
});
