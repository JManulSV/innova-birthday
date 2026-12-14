/**
 * Tests for the client form validation (SPEC 04, step 8).
 */
import { describe, expect, it } from "vitest";

import { clientSchema } from "./schema";

const INTERNAL_ID = "2f0c6c1e-7a1b-4c3d-9e8f-123456789abc";
const CLIENT_ID = "7d1e2f3a-4b5c-4d6e-8f70-89abcdef0123";

/** A valid form with no optional fields; each test overrides what it checks. */
const valid = {
  fullName: "Ana Pérez",
  birthDate: "1990-05-20",
  gender: "female",
  internalCompanyId: INTERNAL_ID,
  clientCompanyId: "",
  email: "",
  phone: "",
  notes: "",
};

/**
 * Returns the first error message of a form that should fail.
 *
 * @param input - Form values to validate.
 * @returns The message, or `undefined` when the input is valid.
 */
function firstError(input: Record<string, string>): string | undefined {
  const result = clientSchema.safeParse(input);
  return result.success ? undefined : result.error.issues[0].message;
}

describe("clientSchema", () => {
  it("accepts a valid form and trims the name", () => {
    const result = clientSchema.safeParse({ ...valid, fullName: "  Ana  " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.fullName).toBe("Ana");
  });

  it("rejects an empty name", () => {
    expect(firstError({ ...valid, fullName: "   " })).toBe(
      "Escribe el nombre completo.",
    );
  });

  it("accepts a 100-character name and rejects 101", () => {
    expect(firstError({ ...valid, fullName: "a".repeat(100) })).toBeUndefined();
    expect(firstError({ ...valid, fullName: "a".repeat(101) })).toBe(
      "El nombre no puede pasar de 100 caracteres.",
    );
  });

  it("rejects a date that is not real", () => {
    expect(firstError({ ...valid, birthDate: "2026-02-30" })).toBe(
      "La fecha de nacimiento no es válida.",
    );
  });

  it("rejects a future birth date", () => {
    expect(firstError({ ...valid, birthDate: "2999-01-01" })).toBe(
      "La fecha de nacimiento no puede ser posterior a hoy.",
    );
  });

  it("rejects a date before 1900", () => {
    expect(firstError({ ...valid, birthDate: "1899-12-31" })).toBe(
      "La fecha de nacimiento debe ser de 1900 o después.",
    );
  });

  it("rejects an empty birth date", () => {
    expect(firstError({ ...valid, birthDate: "" })).toBe(
      "Escribe la fecha de nacimiento.",
    );
  });

  it("turns blank email, phone and notes into null", () => {
    const result = clientSchema.safeParse({
      ...valid,
      email: "   ",
      phone: "",
      notes: "  ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBeNull();
      expect(result.data.phone).toBeNull();
      expect(result.data.notes).toBeNull();
    }
  });

  it("turns an empty client company into null", () => {
    const result = clientSchema.safeParse({ ...valid, clientCompanyId: "" });
    expect(result.success && result.data.clientCompanyId).toBeNull();
  });

  it("accepts a client company id", () => {
    const result = clientSchema.safeParse({
      ...valid,
      clientCompanyId: CLIENT_ID,
    });
    expect(result.success && result.data.clientCompanyId).toBe(CLIENT_ID);
  });

  it("rejects an email without @", () => {
    expect(firstError({ ...valid, email: "ana.ejemplo.com" })).toBe(
      "El correo electrónico no es válido.",
    );
  });

  it("rejects a phone with letters", () => {
    expect(firstError({ ...valid, phone: "55 12ab" })).toBe(
      "El teléfono solo puede tener números, espacios, +, - y paréntesis.",
    );
  });

  it("accepts 500-character notes and rejects 501", () => {
    expect(firstError({ ...valid, notes: "n".repeat(500) })).toBeUndefined();
    expect(firstError({ ...valid, notes: "n".repeat(501) })).toBe(
      "Las notas no pueden pasar de 500 caracteres.",
    );
  });

  it("rejects an internal company that is not a UUID", () => {
    expect(firstError({ ...valid, internalCompanyId: "" })).toBe(
      "Elige la empresa interna.",
    );
  });
});
