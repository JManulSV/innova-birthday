/**
 * Tests for the official holidays and the missing-year rule (SPEC 12, step 3).
 * The missingOfficialYear cases are the rows of its table in SPEC 12.
 */
import { describe, expect, it } from "vitest";
import { missingOfficialYear, officialHolidays } from "./official-holidays";

describe("officialHolidays", () => {
  it("lists the seven 2027 holidays in date order, without October 1", () => {
    expect(officialHolidays(2027)).toEqual([
      { date: "2027-01-01", name: "Año Nuevo" },
      { date: "2027-02-01", name: "Día de la Constitución" },
      { date: "2027-03-15", name: "Natalicio de Benito Juárez" },
      { date: "2027-05-01", name: "Día del Trabajo" },
      { date: "2027-09-16", name: "Día de la Independencia" },
      { date: "2027-11-15", name: "Día de la Revolución" },
      { date: "2027-12-25", name: "Navidad" },
    ]);
  });

  it("gives seven holidays for 2028, with the first and third Mondays computed", () => {
    const dates = officialHolidays(2028).map((holiday) => holiday.date);
    expect(dates).toEqual([
      "2028-01-01",
      "2028-02-07",
      "2028-03-20",
      "2028-05-01",
      "2028-09-16",
      "2028-11-20",
      "2028-12-25",
    ]);
  });

  it("gives eight holidays for 2030, with October 1 sorted between September 16 and November 18", () => {
    expect(officialHolidays(2030)).toEqual([
      { date: "2030-01-01", name: "Año Nuevo" },
      { date: "2030-02-04", name: "Día de la Constitución" },
      { date: "2030-03-18", name: "Natalicio de Benito Juárez" },
      { date: "2030-05-01", name: "Día del Trabajo" },
      { date: "2030-09-16", name: "Día de la Independencia" },
      { date: "2030-10-01", name: "Transmisión del Poder Ejecutivo Federal" },
      { date: "2030-11-18", name: "Día de la Revolución" },
      { date: "2030-12-25", name: "Navidad" },
    ]);
  });

  it("includes October 1 in 2024, the first inauguration year", () => {
    const dates = officialHolidays(2024).map((holiday) => holiday.date);
    expect(dates).toContain("2024-10-01");
  });

  it("does not include October 1 in 2029, between two inaugurations", () => {
    const dates = officialHolidays(2029).map((holiday) => holiday.date);
    expect(dates).not.toContain("2029-10-01");
  });
});

describe("missingOfficialYear", () => {
  it("is null in November when the current year is loaded", () => {
    expect(missingOfficialYear("2027-11-30", new Set([2027]))).toBeNull();
  });

  it("asks for the next year from December 1 when it is not loaded", () => {
    expect(missingOfficialYear("2027-12-01", new Set([2027]))).toBe(2028);
  });

  it("is null in December when the next year is also loaded", () => {
    expect(missingOfficialYear("2027-12-01", new Set([2027, 2028]))).toBeNull();
  });

  it("asks for the current year in January when it is not loaded", () => {
    expect(missingOfficialYear("2028-01-10", new Set([2027]))).toBe(2028);
  });

  it("asks for the current year in December when it is not loaded", () => {
    expect(missingOfficialYear("2028-12-15", new Set([2027]))).toBe(2028);
  });

  it("asks for the current year first when nothing is loaded", () => {
    expect(missingOfficialYear("2027-06-01", new Set())).toBe(2027);
  });
});
