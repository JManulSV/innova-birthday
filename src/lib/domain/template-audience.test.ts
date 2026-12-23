/**
 * Tests for the template audience labels (SPEC 06, step 2).
 */
import { describe, expect, it } from "vitest";
import { AUDIENCES, audienceLabel } from "./template-audience";

describe("AUDIENCES", () => {
  it("lists the three audiences of the database enum", () => {
    expect(AUDIENCES).toEqual(["female", "male", "universal"]);
  });
});

describe("audienceLabel", () => {
  it.each([
    ["female", "Mujer"],
    ["male", "Hombre"],
    ["universal", "Universal"],
  ] as const)("labels %s as %s", (audience, label) => {
    expect(audienceLabel(audience)).toBe(label);
  });
});
