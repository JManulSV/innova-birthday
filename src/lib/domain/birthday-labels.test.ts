/**
 * Tests for the Spanish titles of the Cumpleaños screen (SPEC 08, step 2) and
 * the week titles of the monthly summary (SPEC 10, step 2).
 */
import { describe, expect, it } from "vitest";
import { getPeriod } from "./birthday-period";
import { dayHeading, periodTitle, shortWeekTitle } from "./birthday-labels";

describe("periodTitle", () => {
  it("names a day with its weekday and year", () => {
    expect(periodTitle("day", { from: "2026-12-23", to: "2026-12-23" })).toBe(
      "Miércoles 23 de diciembre de 2026",
    );
  });

  it("names a week inside one month", () => {
    expect(periodTitle("week", getPeriod("week", "2026-12-23"))).toBe(
      "Del 21 al 27 de diciembre de 2026",
    );
  });

  it("names both months of a week across two months", () => {
    expect(periodTitle("week", getPeriod("week", "2026-12-06"))).toBe(
      "Del 30 de noviembre al 6 de diciembre de 2026",
    );
  });

  it("names both years of a week across New Year", () => {
    expect(periodTitle("week", getPeriod("week", "2027-01-01"))).toBe(
      "Del 28 de diciembre de 2026 al 3 de enero de 2027",
    );
  });

  it("names a month", () => {
    expect(periodTitle("month", getPeriod("month", "2026-12-10"))).toBe(
      "Diciembre de 2026",
    );
    expect(periodTitle("month", getPeriod("month", "2027-01-15"))).toBe(
      "Enero de 2027",
    );
  });
});

describe("dayHeading", () => {
  it("names the weekday and the day without the year", () => {
    expect(dayHeading("2026-12-28")).toBe("Lunes 28 de diciembre");
    expect(dayHeading("2027-01-02")).toBe("Sábado 2 de enero");
  });
});

describe("shortWeekTitle", () => {
  it("names a week without the year", () => {
    expect(shortWeekTitle({ from: "2027-01-04", to: "2027-01-10" })).toBe(
      "Del 4 al 10 de enero",
    );
  });

  it("names only the date when the week has a single day", () => {
    expect(shortWeekTitle({ from: "2027-08-01", to: "2027-08-01" })).toBe(
      "1 de agosto",
    );
  });
});
