/**
 * Tests for the Feriados form validation (SPEC 12, step 5): the messages of the
 * "Interface text" table and the range limits.
 */
import { describe, expect, it } from "vitest";

import { holidayCreateSchema, holidayEditSchema } from "./schema";

/** The messages of a failed parse, keyed by field, first message of each. */
function errorsOf(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  if (result.success || !result.error) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "");
    if (!(field in errors)) errors[field] = issue.message;
  }
  return errors;
}

const VALID = { to: "", name: "Navidad", kind: "official" } as const;

describe("holidayCreateSchema", () => {
  it("accepts one day without an end date", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-12-25",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a range of exactly 31 days", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-12-01",
      to: "2027-12-31",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a range of 32 days", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-12-01",
      to: "2028-01-01",
    });
    expect(errorsOf(result).to).toBe("El rango no puede pasar de 31 días.");
  });

  it("refuses an end date before the start", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-12-25",
      to: "2027-12-24",
    });
    expect(errorsOf(result).to).toBe(
      "La fecha final debe ser igual o posterior a la fecha.",
    );
  });

  it("refuses a date that does not exist", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-02-30",
    });
    expect(errorsOf(result).date).toBe("Escribe una fecha válida.");
  });

  it("refuses a missing date", () => {
    const result = holidayCreateSchema.safeParse({ ...VALID, date: "" });
    expect(errorsOf(result).date).toBe("Escribe una fecha válida.");
  });

  it("refuses a year before 2000", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "1999-12-31",
    });
    expect(errorsOf(result).date).toBe("El año debe estar entre 2000 y 2100.");
  });

  it("refuses a year after 2100", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2101-01-01",
    });
    expect(errorsOf(result).date).toBe("El año debe estar entre 2000 y 2100.");
  });

  it("refuses an end date that is not real", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-12-01",
      to: "2027-13-01",
    });
    expect(errorsOf(result).to).toBe("Escribe una fecha válida.");
  });

  it("refuses an empty name, and trims a spaced one", () => {
    expect(
      errorsOf(
        holidayCreateSchema.safeParse({
          ...VALID,
          date: "2027-12-25",
          name: "   ",
        }),
      ).name,
    ).toBe("Escribe el nombre.");
    const spaced = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-12-25",
      name: "  Navidad  ",
    });
    expect(spaced.success && spaced.data.name).toBe("Navidad");
  });

  it("refuses a name longer than 100 characters", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-12-25",
      name: "a".repeat(101),
    });
    expect(errorsOf(result).name).toBe(
      "El nombre no puede pasar de 100 caracteres.",
    );
  });

  it("refuses an unknown type", () => {
    const result = holidayCreateSchema.safeParse({
      ...VALID,
      date: "2027-12-25",
      kind: "half",
    });
    expect(errorsOf(result).kind).toBe("Elige el tipo.");
  });
});

describe("holidayEditSchema", () => {
  it("accepts a move to another date with the same name and type", () => {
    const result = holidayEditSchema.safeParse({
      date: "2027-12-24",
      name: "Navidad",
      kind: "company",
    });
    expect(result.success).toBe(true);
  });

  it("refuses an invalid date with its message", () => {
    const result = holidayEditSchema.safeParse({
      date: "no-date",
      name: "Navidad",
      kind: "company",
    });
    expect(errorsOf(result).date).toBe("Escribe una fecha válida.");
  });
});
