/**
 * Tests for birthdays inside a period (SPEC 08, step 1). Covers BR-04 and BR-05.
 */
import { describe, expect, it } from "vitest";
import {
  birthdayInPeriod,
  birthdayInYear,
  birthdayToGreet,
  groupByBirthday,
} from "./birthdays";

describe("birthdayInYear (BR-05)", () => {
  it("moves February 29 to February 28 in a non-leap year", () => {
    expect(birthdayInYear("1992-02-29", 2027)).toBe("2027-02-28");
  });

  it("keeps February 29 in a leap year", () => {
    expect(birthdayInYear("1992-02-29", 2028)).toBe("2028-02-29");
  });

  it("treats 1900 as a non-leap year and 2000 as a leap year", () => {
    expect(birthdayInYear("1992-02-29", 2100)).toBe("2100-02-28");
    expect(birthdayInYear("1992-02-29", 2000)).toBe("2000-02-29");
  });

  it("keeps other dates unchanged", () => {
    expect(birthdayInYear("1990-01-02", 2027)).toBe("2027-01-02");
  });
});

describe("birthdayInPeriod (BR-04)", () => {
  it("finds a birthday in a week that crosses New Year", () => {
    // BR-04 example: born 1990-01-02, the target date is 2027-01-02.
    const period = { from: "2026-12-28", to: "2027-01-03" };
    expect(birthdayInPeriod("1990-01-02", period)).toBe("2027-01-02");
  });

  it("returns null when the birthday is outside the period", () => {
    const period = { from: "2027-02-01", to: "2027-02-28" };
    expect(birthdayInPeriod("1990-01-02", period)).toBeNull();
  });

  it("does not count a date on or before the birth date", () => {
    // Born 2026-12-23: the birthday in 2026 is the birth day itself, so it does not count.
    const period = { from: "2026-12-21", to: "2026-12-27" };
    expect(birthdayInPeriod("2026-12-23", period)).toBeNull();
    expect(birthdayInPeriod("2026-12-25", period)).toBeNull();
  });

  it("returns the birthday of a February 29 client in February 28 of a non-leap year", () => {
    const period = { from: "2027-02-01", to: "2027-02-28" };
    expect(birthdayInPeriod("1992-02-29", period)).toBe("2027-02-28");
  });

  it("does not return a February 29 birthday in February 28 for a leap year period", () => {
    const period = { from: "2028-02-01", to: "2028-02-29" };
    expect(birthdayInPeriod("1992-02-29", period)).toBe("2028-02-29");
  });
});

describe("groupByBirthday", () => {
  const clients = [
    { name: "B", birth_date: "1990-02-15" },
    { name: "A", birth_date: "1985-02-15" },
    { name: "C", birth_date: "1970-02-28" },
    { name: "D", birth_date: "1992-02-29" },
    { name: "E", birth_date: "1960-03-01" },
    { name: "F", birth_date: "2027-02-15" },
  ];

  it("returns only days with birthdays, in date order, keeping input order", () => {
    const groups = groupByBirthday(clients, {
      from: "2027-02-01",
      to: "2027-02-28",
    });
    expect(groups.map((group) => group.date)).toEqual([
      "2027-02-15",
      "2027-02-28",
    ]);
    expect(groups[0].clients.map((client) => client.name)).toEqual(["B", "A"]);
    expect(groups[1].clients.map((client) => client.name)).toEqual(["C", "D"]);
  });

  it("does not include the client born on the birth day itself", () => {
    const groups = groupByBirthday(clients, {
      from: "2027-02-01",
      to: "2027-02-28",
    });
    const names = groups.flatMap((group) =>
      group.clients.map((client) => client.name),
    );
    expect(names).not.toContain("F");
  });

  it("returns an empty list when nobody has a birthday", () => {
    expect(
      groupByBirthday(clients, { from: "2027-04-01", to: "2027-04-30" }),
    ).toEqual([]);
  });
});

describe("birthdayToGreet (SPEC 09, BR-05)", () => {
  it("gives the birthday of a later year", () => {
    expect(birthdayToGreet("1990-01-02", 2027)).toBe("2027-01-02");
  });

  it("moves February 29 to February 28 in a non-leap year", () => {
    expect(birthdayToGreet("1992-02-29", 2027)).toBe("2027-02-28");
  });

  it("keeps February 29 in a leap year", () => {
    expect(birthdayToGreet("1992-02-29", 2028)).toBe("2028-02-29");
  });

  it("returns null for the birth year itself, even when it is the birth date", () => {
    expect(birthdayToGreet("1992-02-29", 1992)).toBeNull();
    expect(birthdayToGreet("1990-01-02", 1990)).toBeNull();
  });

  it("returns null for a year before the birth", () => {
    expect(birthdayToGreet("1990-01-02", 1989)).toBeNull();
  });
});
