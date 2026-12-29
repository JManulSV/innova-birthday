/**
 * Tests for the periods of the Cumpleaños screen (SPEC 08, step 1) and
 * the weeks of the monthly summary (SPEC 10, step 2).
 */
import { describe, expect, it } from "vitest";
import {
  addDays,
  getPeriod,
  monthsInPeriod,
  shiftDate,
  weeksOfMonth,
} from "./birthday-period";

describe("getPeriod", () => {
  it("returns Monday to Sunday for a Wednesday, a Monday and a Sunday", () => {
    const expected = { from: "2026-12-21", to: "2026-12-27" };
    expect(getPeriod("week", "2026-12-23")).toEqual(expected);
    expect(getPeriod("week", "2026-12-21")).toEqual(expected);
    expect(getPeriod("week", "2026-12-27")).toEqual(expected);
  });

  it("covers a week across two months and across two years", () => {
    expect(getPeriod("week", "2026-02-01")).toEqual({
      from: "2026-01-26",
      to: "2026-02-01",
    });
    expect(getPeriod("week", "2027-01-01")).toEqual({
      from: "2026-12-28",
      to: "2027-01-03",
    });
  });

  it("returns the whole month for February of a leap and a non-leap year", () => {
    expect(getPeriod("month", "2028-02-10")).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    expect(getPeriod("month", "2027-02-10")).toEqual({
      from: "2027-02-01",
      to: "2027-02-28",
    });
  });

  it("returns the same day for a day view", () => {
    expect(getPeriod("day", "2027-01-02")).toEqual({
      from: "2027-01-02",
      to: "2027-01-02",
    });
  });
});

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});

describe("shiftDate", () => {
  it("moves a day by 1 and a week by 7", () => {
    expect(shiftDate("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("day", "2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftDate("week", "2026-12-23", 1)).toBe("2026-12-30");
  });

  it("moves a month to day 1 so January 31 does not skip February", () => {
    expect(shiftDate("month", "2026-01-31", 1)).toBe("2026-02-01");
    expect(shiftDate("month", "2026-01-31", -1)).toBe("2025-12-01");
    expect(shiftDate("month", "2026-12-15", 1)).toBe("2027-01-01");
  });
});

describe("monthsInPeriod", () => {
  it("returns one month for a period inside a month", () => {
    expect(monthsInPeriod({ from: "2027-02-01", to: "2027-02-28" })).toEqual([
      2,
    ]);
  });

  it("returns both months for a week across two months", () => {
    expect(monthsInPeriod({ from: "2026-01-26", to: "2026-02-01" })).toEqual([
      1, 2,
    ]);
  });

  it("returns December and January for a week across New Year", () => {
    expect(monthsInPeriod({ from: "2026-12-28", to: "2027-01-03" })).toEqual([
      12, 1,
    ]);
  });
});

describe("weeksOfMonth", () => {
  it("trims the first and last week of January 2027 to the month", () => {
    expect(weeksOfMonth(getPeriod("month", "2027-01-01"))).toEqual([
      { from: "2027-01-01", to: "2027-01-03" },
      { from: "2027-01-04", to: "2027-01-10" },
      { from: "2027-01-11", to: "2027-01-17" },
      { from: "2027-01-18", to: "2027-01-24" },
      { from: "2027-01-25", to: "2027-01-31" },
    ]);
  });

  it("returns 4 full weeks for February 2027", () => {
    expect(weeksOfMonth(getPeriod("month", "2027-02-01"))).toEqual([
      { from: "2027-02-01", to: "2027-02-07" },
      { from: "2027-02-08", to: "2027-02-14" },
      { from: "2027-02-15", to: "2027-02-21" },
      { from: "2027-02-22", to: "2027-02-28" },
    ]);
  });

  it("returns 6 weeks for August 2027, the first one with a single day", () => {
    const weeks = weeksOfMonth(getPeriod("month", "2027-08-01"));
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual({ from: "2027-08-01", to: "2027-08-01" });
    expect(weeks[5]).toEqual({ from: "2027-08-30", to: "2027-08-31" });
  });
});
