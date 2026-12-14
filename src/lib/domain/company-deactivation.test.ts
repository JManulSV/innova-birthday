/**
 * Tests for the BR-12 refusal message (SPEC 04, step 10).
 */
import { describe, expect, it } from "vitest";

import { deactivationRefusal } from "./company-deactivation";

describe("deactivationRefusal", () => {
  it("uses the singular for one active client", () => {
    expect(deactivationRefusal(1)).toBe(
      "No se puede desactivar: tiene 1 cliente activo. Reasígnalos primero.",
    );
  });

  it("uses the plural with the exact count", () => {
    expect(deactivationRefusal(3)).toBe(
      "No se puede desactivar: tiene 3 clientes activos. Reasígnalos primero.",
    );
  });
});
