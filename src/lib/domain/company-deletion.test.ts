/**
 * Tests for company deletion rules and texts (SPEC 05, step 2).
 */
import { describe, expect, it } from "vitest";
import {
  companyDeletedMessage,
  deletionWarning,
  isConfirmationMatch,
  needsTypedConfirmation,
} from "./company-deletion";

describe("needsTypedConfirmation", () => {
  it.each([
    [0, false],
    [1, true],
    [5, true],
  ])("with %i clients returns %s", (clientCount, expected) => {
    expect(needsTypedConfirmation(clientCount)).toBe(expected);
  });
});

describe("isConfirmationMatch", () => {
  const NAME = "Empresa interna 01";

  it("accepts the exact name", () => {
    expect(isConfirmationMatch(NAME, NAME)).toBe(true);
  });

  it("ignores surrounding spaces", () => {
    expect(isConfirmationMatch("  Empresa interna 01 ", NAME)).toBe(true);
  });

  it("rejects a different case", () => {
    expect(isConfirmationMatch("empresa interna 01", NAME)).toBe(false);
  });

  it("rejects a partial name", () => {
    expect(isConfirmationMatch("Empresa interna", NAME)).toBe(false);
  });

  it("rejects an empty field", () => {
    expect(isConfirmationMatch("", NAME)).toBe(false);
  });
});

describe("deletionWarning", () => {
  it("uses the singular text for one client", () => {
    expect(deletionWarning(1)).toBe(
      "Se eliminarán permanentemente la empresa y su único cliente. Esta acción no se puede deshacer.",
    );
  });

  it("shows the number of clients when there are several", () => {
    expect(deletionWarning(5)).toBe(
      "Se eliminarán permanentemente la empresa y sus 5 clientes (activos e inactivos). Esta acción no se puede deshacer.",
    );
  });
});

describe("companyDeletedMessage", () => {
  it.each([
    [0, "Empresa eliminada."],
    [1, "Empresa eliminada junto con 1 cliente."],
    [5, "Empresa eliminada junto con 5 clientes."],
  ])("with %i deleted clients says the right toast", (deleted, expected) => {
    expect(companyDeletedMessage(deleted)).toBe(expected);
  });
});
