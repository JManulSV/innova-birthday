/**
 * Tests for company deletion rules and texts (SPEC 05, step 2; SPEC 06, step 4).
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
    [{ clients: 0, templates: 0 }, false],
    [{ clients: 1, templates: 0 }, true],
    [{ clients: 5, templates: 0 }, true],
    [{ clients: 0, templates: 1 }, true],
    [{ clients: 2, templates: 3 }, true],
  ])("with %j returns %s", (contents, expected) => {
    expect(needsTypedConfirmation(contents)).toBe(expected);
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
  it("does not mention the send history when the company has no clients", () => {
    expect(deletionWarning({ clients: 0, templates: 2 })).not.toContain(
      "historial de envíos",
    );
  });

  it("uses the singular text for one client", () => {
    expect(deletionWarning({ clients: 1, templates: 0 })).toBe(
      "Se eliminarán permanentemente la empresa y su único cliente. También se eliminará el historial de envíos de sus clientes. Esta acción no se puede deshacer.",
    );
  });

  it("shows the number of clients when there are several", () => {
    expect(deletionWarning({ clients: 5, templates: 0 })).toBe(
      "Se eliminarán permanentemente la empresa y sus 5 clientes (activos e inactivos). También se eliminará el historial de envíos de sus clientes. Esta acción no se puede deshacer.",
    );
  });

  it("uses the singular text for one template and no clients", () => {
    expect(deletionWarning({ clients: 0, templates: 1 })).toBe(
      "Se eliminarán permanentemente la empresa y su única plantilla. Esta acción no se puede deshacer.",
    );
  });

  it("shows the number of templates when there are several and no clients", () => {
    expect(deletionWarning({ clients: 0, templates: 2 })).toBe(
      "Se eliminarán permanentemente la empresa y sus 2 plantillas (activas e inactivas). Esta acción no se puede deshacer.",
    );
  });

  it.each([
    [
      { clients: 1, templates: 1 },
      "Se eliminarán permanentemente la empresa, 1 cliente y 1 plantilla (activos e inactivos). También se eliminará el historial de envíos de sus clientes. Esta acción no se puede deshacer.",
    ],
    [
      { clients: 20, templates: 3 },
      "Se eliminarán permanentemente la empresa, 20 clientes y 3 plantillas (activos e inactivos). También se eliminará el historial de envíos de sus clientes. Esta acción no se puede deshacer.",
    ],
  ])("counts both clients and templates for %j", (contents, expected) => {
    expect(deletionWarning(contents)).toBe(expected);
  });
});

describe("companyDeletedMessage", () => {
  it.each([
    [{ clients: 0, templates: 0 }, "Empresa eliminada."],
    [{ clients: 1, templates: 0 }, "Empresa eliminada junto con 1 cliente."],
    [{ clients: 5, templates: 0 }, "Empresa eliminada junto con 5 clientes."],
    [{ clients: 0, templates: 1 }, "Empresa eliminada junto con 1 plantilla."],
    [{ clients: 0, templates: 2 }, "Empresa eliminada junto con 2 plantillas."],
    [
      { clients: 20, templates: 1 },
      "Empresa eliminada junto con 20 clientes y 1 plantilla.",
    ],
    [
      { clients: 1, templates: 2 },
      "Empresa eliminada junto con 1 cliente y 2 plantillas.",
    ],
  ])("with %j says the right toast", (deleted, expected) => {
    expect(companyDeletedMessage(deleted)).toBe(expected);
  });
});
