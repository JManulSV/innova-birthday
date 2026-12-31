/**
 * Tests for business days and daily coverage (SPEC 12, step 2). Every row of
 * the BR-01 and BR-03 tables in docs/business-rules.md is a case here.
 */
import { describe, expect, it } from "vitest";
import { getCoveredDates, isBusinessDay, isWeekend } from "./business-days";

const NO_HOLIDAYS: ReadonlySet<string> = new Set();

describe("isWeekend", () => {
  it("is true for Saturday and Sunday", () => {
    expect(isWeekend("2026-12-12")).toBe(true);
    expect(isWeekend("2026-12-13")).toBe(true);
  });

  it("is false for a weekday", () => {
    expect(isWeekend("2026-12-07")).toBe(false);
  });
});

describe("isBusinessDay (BR-01)", () => {
  it("is true for a Monday with no holiday", () => {
    expect(isBusinessDay("2026-12-07", NO_HOLIDAYS)).toBe(true);
  });

  it("is false for a Saturday with no holiday", () => {
    expect(isBusinessDay("2026-12-12", NO_HOLIDAYS)).toBe(false);
  });

  it("is false for a Friday that is a holiday", () => {
    expect(isBusinessDay("2026-12-25", new Set(["2026-12-25"]))).toBe(false);
  });

  it("is false for a holiday on a Saturday, because of the weekend", () => {
    expect(isBusinessDay("2026-12-12", new Set(["2026-12-12"]))).toBe(false);
  });
});

describe("getCoveredDates (BR-03)", () => {
  it("covers only today on a normal Monday", () => {
    expect(getCoveredDates("2026-12-07", NO_HOLIDAYS)).toEqual(["2026-12-07"]);
  });

  it("covers Friday and the weekend that follows", () => {
    expect(getCoveredDates("2026-12-11", NO_HOLIDAYS)).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });

  it("covers nothing on a Saturday", () => {
    expect(getCoveredDates("2026-12-12", NO_HOLIDAYS)).toEqual([]);
  });

  it("covers Tuesday and a holiday on Wednesday", () => {
    expect(getCoveredDates("2026-12-08", new Set(["2026-12-09"]))).toEqual([
      "2026-12-08",
      "2026-12-09",
    ]);
  });

  it("covers Thursday, a holiday on Friday and the weekend", () => {
    expect(getCoveredDates("2026-12-03", new Set(["2026-12-04"]))).toEqual([
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });

  it("covers Christmas Eve, Christmas and the weekend that follows", () => {
    expect(getCoveredDates("2026-12-24", new Set(["2026-12-25"]))).toEqual([
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
  });

  it("crosses the year when New Year's Day follows the weekend", () => {
    expect(getCoveredDates("2026-12-31", new Set(["2027-01-01"]))).toEqual([
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  it("covers nothing when today is a holiday", () => {
    expect(getCoveredDates("2026-12-25", new Set(["2026-12-25"]))).toEqual([]);
  });
});
