/**
 * Tests for birth date validation and display (SPEC 04, step 3).
 */
import { describe, expect, it } from "vitest";
import { formatBirthDate, isValidBirthDate } from "./birth-date";

const TODAY = "2026-12-11";

describe("isValidBirthDate", () => {
  it("accepts a valid past date", () => {
    expect(isValidBirthDate("1990-05-20", TODAY)).toBe(true);
  });

  it.each(["2026-02-30", "1993-02-29", "2026-13-01", "2026-04-31"])(
    "rejects %s because it is not a real calendar date",
    (value) => {
      expect(isValidBirthDate(value, TODAY)).toBe(false);
    },
  );

  it("accepts 1992-02-29, a leap day", () => {
    expect(isValidBirthDate("1992-02-29", TODAY)).toBe(true);
  });

  it("rejects 1899-12-31, one day before the lower bound", () => {
    expect(isValidBirthDate("1899-12-31", TODAY)).toBe(false);
  });

  it("accepts 1900-01-01, the lower bound", () => {
    expect(isValidBirthDate("1900-01-01", TODAY)).toBe(true);
  });

  it("accepts today", () => {
    expect(isValidBirthDate(TODAY, TODAY)).toBe(true);
  });

  it("rejects tomorrow", () => {
    expect(isValidBirthDate("2026-12-12", TODAY)).toBe(false);
  });

  it("rejects text that is not in YYYY-MM-DD form", () => {
    expect(isValidBirthDate("11/12/1990", TODAY)).toBe(false);
    expect(isValidBirthDate("", TODAY)).toBe(false);
  });
});

describe("formatBirthDate", () => {
  it("turns YYYY-MM-DD into DD/MM/YYYY", () => {
    expect(formatBirthDate("1990-01-02")).toBe("02/01/1990");
  });
});
