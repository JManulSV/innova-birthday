/**
 * Tests for the Mexico City business date (SPEC 04, step 3).
 */
import { describe, expect, it } from "vitest";
import {
  formatMexicoDateTime,
  greetingYear,
  todayInMexico,
} from "./mexico-date";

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

describe("formatMexicoDateTime", () => {
  it("formats the Mexico City clock as DD/MM/YYYY a las HH:MM", () => {
    // 15:15 UTC is 09:15 in Mexico City (UTC-6, no DST).
    expect(formatMexicoDateTime("2026-12-24T15:15:00Z")).toBe(
      "24/12/2026 a las 09:15",
    );
  });

  it("gives the Mexico City day when the UTC day is already the next one", () => {
    // 03:15 UTC on Dec 25 is still 21:15 on Dec 24 in Mexico City.
    expect(formatMexicoDateTime("2026-12-25T03:15:00Z")).toBe(
      "24/12/2026 a las 21:15",
    );
  });

  it("uses 00 for midnight, not 24", () => {
    expect(formatMexicoDateTime("2027-01-01T06:00:00Z")).toBe(
      "01/01/2027 a las 00:00",
    );
  });
});
