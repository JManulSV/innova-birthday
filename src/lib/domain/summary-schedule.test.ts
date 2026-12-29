/**
 * Tests for the days on which each summary is due (SPEC 10, step 2).
 */
import { describe, expect, it } from "vitest";
import { dueSummaries, type DueSummary } from "./summary-schedule";

const WEEK_OF_DECEMBER_28: DueSummary = {
  type: "weekly",
  period: { from: "2026-12-28", to: "2027-01-03" },
};
const JANUARY: DueSummary = {
  type: "monthly",
  period: { from: "2027-01-01", to: "2027-01-31" },
};
const FEBRUARY: DueSummary = {
  type: "monthly",
  period: { from: "2027-02-01", to: "2027-02-28" },
};
const WEEK_OF_FEBRUARY_1: DueSummary = {
  type: "weekly",
  period: { from: "2027-02-01", to: "2027-02-07" },
};

describe("dueSummaries", () => {
  it.each<[string, string, DueSummary[]]>([
    ["2026-12-28", "Monday", [WEEK_OF_DECEMBER_28]],
    ["2026-12-30", "Wednesday", [WEEK_OF_DECEMBER_28]],
    ["2026-12-31", "Thursday", []],
    ["2027-01-01", "Friday, day 1", [JANUARY]],
    ["2027-01-03", "Sunday, day 3", [JANUARY]],
    ["2027-02-01", "Monday, day 1", [FEBRUARY, WEEK_OF_FEBRUARY_1]],
    ["2027-02-04", "Thursday, day 4", []],
  ])("on %s (%s) returns the due summaries", (today, _weekday, expected) => {
    expect(dueSummaries(today)).toEqual(expected);
  });
});
