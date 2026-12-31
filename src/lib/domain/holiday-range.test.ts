/**
 * Tests for planning the dates of a holiday form (SPEC 12, step 3). The first
 * four cases are the rows of the planHolidayDates table in SPEC 12.
 */
import { describe, expect, it } from "vitest";
import { planHolidayDates } from "./holiday-range";

const NONE: ReadonlySet<string> = new Set();

describe("planHolidayDates", () => {
  it("skips weekends and the existing holiday across the new year", () => {
    const plan = planHolidayDates({
      from: "2027-12-21",
      to: "2028-01-01",
      existing: new Set(["2027-12-25"]),
    });
    expect(plan.dates).toHaveLength(9);
    expect(plan.dates).toContain("2027-12-21");
    expect(plan.dates).toContain("2027-12-31");
    expect(plan.dates).not.toContain("2027-12-25");
    expect(plan.skipped).toBe(3);
  });

  it("skips only the existing holiday of a weekday range", () => {
    const plan = planHolidayDates({
      from: "2027-09-13",
      to: "2027-09-17",
      existing: new Set(["2027-09-16"]),
    });
    expect(plan).toEqual({
      dates: ["2027-09-13", "2027-09-14", "2027-09-15", "2027-09-17"],
      skipped: 1,
    });
  });

  it("saves a single Saturday, because a weekend is accepted without an end date", () => {
    expect(
      planHolidayDates({ from: "2027-12-11", to: null, existing: NONE }),
    ).toEqual({ dates: ["2027-12-11"], skipped: 0 });
  });

  it("saves nothing for a single date that is already a holiday", () => {
    expect(
      planHolidayDates({
        from: "2027-12-25",
        to: null,
        existing: new Set(["2027-12-25"]),
      }),
    ).toEqual({ dates: [], skipped: 1 });
  });

  it("treats an end equal to the start as a single day", () => {
    expect(
      planHolidayDates({
        from: "2027-12-11",
        to: "2027-12-11",
        existing: NONE,
      }),
    ).toEqual({ dates: ["2027-12-11"], skipped: 0 });
  });

  it("keeps every weekday of a range with no existing holidays", () => {
    expect(
      planHolidayDates({
        from: "2027-09-13",
        to: "2027-09-17",
        existing: NONE,
      }),
    ).toEqual({
      dates: [
        "2027-09-13",
        "2027-09-14",
        "2027-09-15",
        "2027-09-16",
        "2027-09-17",
      ],
      skipped: 0,
    });
  });

  it("saves nothing from a range made only of weekend days", () => {
    const plan = planHolidayDates({
      from: "2027-12-25",
      to: "2027-12-26",
      existing: NONE,
    });
    expect(plan).toEqual({ dates: [], skipped: 2 });
  });
});
