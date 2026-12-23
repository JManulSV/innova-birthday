/**
 * Tests for the template form schema (SPEC 06, step 6).
 */
import { describe, expect, it } from "vitest";

import { templateSchema } from "./schema";

const VALID = {
  name: "Plantilla de mujeres",
  internalCompanyId: "3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f",
  audience: "female",
};

/**
 * Returns the first message of a failed parse.
 *
 * @param input - The values to parse.
 * @returns The Spanish message, or `null` when the values are valid.
 */
function firstMessage(input: unknown): string | null {
  const result = templateSchema.safeParse(input);
  return result.success ? null : result.error.issues[0].message;
}

describe("templateSchema", () => {
  it("accepts valid values", () => {
    expect(templateSchema.safeParse(VALID).success).toBe(true);
  });

  it("trims the name", () => {
    const result = templateSchema.safeParse({ ...VALID, name: "  Uno  " });
    expect(result.success && result.data.name).toBe("Uno");
  });

  it("asks for the name when it is empty or only spaces", () => {
    expect(firstMessage({ ...VALID, name: "" })).toBe("Escribe el nombre.");
    expect(firstMessage({ ...VALID, name: "   " })).toBe("Escribe el nombre.");
  });

  it("accepts a name of exactly 100 characters", () => {
    expect(firstMessage({ ...VALID, name: "a".repeat(100) })).toBeNull();
  });

  it("refuses a name of 101 characters", () => {
    expect(firstMessage({ ...VALID, name: "a".repeat(101) })).toBe(
      "El nombre no puede pasar de 100 caracteres.",
    );
  });

  it("asks for the internal company when it is missing or not a UUID", () => {
    expect(firstMessage({ ...VALID, internalCompanyId: "" })).toBe(
      "Elige la empresa interna.",
    );
    expect(firstMessage({ ...VALID, internalCompanyId: "abc" })).toBe(
      "Elige la empresa interna.",
    );
  });

  it.each(["female", "male", "universal"])(
    "accepts the audience %s",
    (audience) => {
      expect(firstMessage({ ...VALID, audience })).toBeNull();
    },
  );

  it("asks for the audience when it is missing or unknown", () => {
    expect(firstMessage({ ...VALID, audience: "" })).toBe(
      "Elige la audiencia.",
    );
    expect(firstMessage({ ...VALID, audience: "kids" })).toBe(
      "Elige la audiencia.",
    );
  });
});
