/**
 * Tests for the Cumpleaños URL parameters and links (SPEC 08, step 2).
 */
import { describe, expect, it } from "vitest";
import {
  buildBirthdaysHref,
  buildGreetingHref,
  parseBirthdayYear,
  parseDate,
  parseView,
} from "./birthday-params";

const TODAY = "2026-12-23";

describe("parseView", () => {
  it("accepts day, week and month", () => {
    expect(parseView("day")).toBe("day");
    expect(parseView("week")).toBe("week");
    expect(parseView("month")).toBe("month");
  });

  it("returns undefined for missing, unknown or repeated values", () => {
    expect(parseView(undefined)).toBeUndefined();
    expect(parseView("year")).toBeUndefined();
    expect(parseView(["week", "month"])).toBeUndefined();
  });
});

describe("parseDate", () => {
  it("keeps a real date inside the accepted years", () => {
    expect(parseDate("2027-02-01", TODAY)).toBe("2027-02-01");
    expect(parseDate("2000-01-01", TODAY)).toBe("2000-01-01");
    expect(parseDate("2100-12-31", TODAY)).toBe("2100-12-31");
  });

  it("uses today when the date is missing, unreal, malformed or out of range", () => {
    expect(parseDate(undefined, TODAY)).toBe(TODAY);
    expect(parseDate("2027-02-30", TODAY)).toBe(TODAY);
    expect(parseDate("2027-2-1", TODAY)).toBe(TODAY);
    expect(parseDate("1999-12-31", TODAY)).toBe(TODAY);
    expect(parseDate("2101-01-01", TODAY)).toBe(TODAY);
    expect(parseDate(["2027-02-01", "2027-02-02"], TODAY)).toBe(TODAY);
  });
});

describe("parseBirthdayYear", () => {
  it("keeps a year from 2000 to 2100", () => {
    expect(parseBirthdayYear("2027", 2026)).toBe(2027);
    expect(parseBirthdayYear("2100", 2026)).toBe(2100);
  });

  it("uses the current year when the value is missing, text or out of range", () => {
    expect(parseBirthdayYear(undefined, 2026)).toBe(2026);
    expect(parseBirthdayYear("abc", 2026)).toBe(2026);
    expect(parseBirthdayYear("1999", 2026)).toBe(2026);
    expect(parseBirthdayYear("2101", 2026)).toBe(2026);
    expect(parseBirthdayYear("27", 2026)).toBe(2026);
    expect(parseBirthdayYear(["2027"], 2026)).toBe(2026);
  });
});

describe("buildBirthdaysHref", () => {
  it("builds the link with view and date", () => {
    expect(buildBirthdaysHref({ view: "week", date: "2026-12-23" })).toBe(
      "/birthdays?view=week&date=2026-12-23",
    );
  });

  it("adds the company when there is one", () => {
    expect(
      buildBirthdaysHref({
        view: "month",
        date: "2027-02-01",
        internalCompany: "3f0c9a2e-7b1d-4c3a-9e5f-2a6b8c1d0e4f",
      }),
    ).toBe(
      "/birthdays?view=month&date=2027-02-01&internalCompany=3f0c9a2e-7b1d-4c3a-9e5f-2a6b8c1d0e4f",
    );
  });
});

describe("buildGreetingHref", () => {
  it("carries the year and the state to return to", () => {
    expect(
      buildGreetingHref("client-1", 2027, { view: "week", date: "2026-12-28" }),
    ).toBe("/clients/client-1/greeting?year=2027&view=week&date=2026-12-28");
  });

  it("carries the company filter too", () => {
    expect(
      buildGreetingHref("client-1", 2027, {
        view: "week",
        date: "2026-12-28",
        internalCompany: "3f0c9a2e-7b1d-4c3a-9e5f-2a6b8c1d0e4f",
      }),
    ).toBe(
      "/clients/client-1/greeting?year=2027&view=week&date=2026-12-28&internalCompany=3f0c9a2e-7b1d-4c3a-9e5f-2a6b8c1d0e4f",
    );
  });
});
