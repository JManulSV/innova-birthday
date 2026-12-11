/**
 * Tests for the client company form schema (SPEC 03, step 6).
 */
import { describe, expect, it } from "vitest";

import { clientCompanySchema } from "./schema";

/**
 * Returns the first Spanish message of a failed parse.
 *
 * @param input - The raw form values to parse.
 * @returns The message of the first issue, or `undefined` when parsing succeeds.
 */
function firstMessage(input: { name: string; notes: string }) {
  const result = clientCompanySchema.safeParse(input);
  return result.success ? undefined : result.error.issues[0].message;
}

describe("clientCompanySchema", () => {
  it("trims the surrounding spaces of the name", () => {
    expect(
      clientCompanySchema.parse({ name: "  Acme  ", notes: "" }).name,
    ).toBe("Acme");
  });

  it("rejects an empty name with the Spanish message", () => {
    expect(firstMessage({ name: "", notes: "" })).toBe("Escribe el nombre.");
  });

  it("rejects a name that is only spaces, as empty", () => {
    expect(firstMessage({ name: "   ", notes: "" })).toBe("Escribe el nombre.");
  });

  it("accepts a name of exactly 100 characters", () => {
    expect(
      clientCompanySchema.safeParse({ name: "a".repeat(100), notes: "" })
        .success,
    ).toBe(true);
  });

  it("rejects a 101-character name with the Spanish message", () => {
    expect(firstMessage({ name: "a".repeat(101), notes: "" })).toBe(
      "El nombre no puede pasar de 100 caracteres.",
    );
  });

  it("stores empty notes as null", () => {
    expect(clientCompanySchema.parse({ name: "Acme", notes: "" }).notes).toBe(
      null,
    );
  });

  it("stores notes that are only spaces as null", () => {
    expect(
      clientCompanySchema.parse({ name: "Acme", notes: "   " }).notes,
    ).toBe(null);
  });

  it("trims the surrounding spaces of the notes", () => {
    expect(
      clientCompanySchema.parse({ name: "Acme", notes: "  Nota  " }).notes,
    ).toBe("Nota");
  });

  it("accepts notes of exactly 500 characters", () => {
    expect(
      clientCompanySchema.safeParse({ name: "Acme", notes: "a".repeat(500) })
        .success,
    ).toBe(true);
  });

  it("rejects notes of 501 characters with the Spanish message", () => {
    expect(firstMessage({ name: "Acme", notes: "a".repeat(501) })).toBe(
      "Las notas no pueden pasar de 500 caracteres.",
    );
  });
});
