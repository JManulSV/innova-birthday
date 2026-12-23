/**
 * Tests for the Mexico City business date (SPEC 04, step 3).
 */
import { describe, expect, it } from "vitest";
import { greetingYear, todayInMexico } from "./mexico-date";

describe("todayInMexico", () => {
  it("gives the previous day for an instant after midnight UTC", () => {
    // 03:00 UTC is still the evening of Dec 11 in Mexico City (UTC-6, no DST).
    expect(todayInMexico(new Date("2026-12-12T03:00:00Z"))).toBe("2026-12-11");
  });

  it("gives the same day during Mexico City daytime", () => {
    expect(todayInMexico(new Date("2026-12-11T18:00:00Z"))).toBe("2026-12-11");
  });
});

describe("greetingYear", () => {
  it("uses the year in Mexico City, so New Year's Eve in UTC still gives the old year", () => {
    // 2027-01-01 03:00 UTC is still Dec 31, 2026 in Mexico City.
    expect(greetingYear(new Date("2027-01-01T03:00:00Z"))).toBe(2026);
  });
});
