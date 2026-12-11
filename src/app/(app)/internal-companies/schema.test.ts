/**
 * Tests for the internal company form schema (SPEC 02, step 7).
 */
import { describe, expect, it } from "vitest";

import { internalCompanySchema } from "./schema";

describe("internalCompanySchema", () => {
  it("trims the surrounding spaces of the name", () => {
    expect(internalCompanySchema.parse({ name: "  Acme  " })).toEqual({
      name: "Acme",
    });
  });

  it("accepts a name of exactly 100 characters", () => {
    const name = "a".repeat(100);
    expect(internalCompanySchema.safeParse({ name }).success).toBe(true);
  });

  it("rejects an empty name with the Spanish message", () => {
    const result = internalCompanySchema.safeParse({ name: "" });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].message).toBe("Escribe el nombre.");
  });

  it("rejects a name that is only spaces, as empty", () => {
    const result = internalCompanySchema.safeParse({ name: "   " });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].message).toBe("Escribe el nombre.");
  });

  it("rejects a 101-character name with the Spanish message", () => {
    const result = internalCompanySchema.safeParse({ name: "a".repeat(101) });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].message).toBe(
        "El nombre no puede pasar de 100 caracteres.",
      );
  });
});
