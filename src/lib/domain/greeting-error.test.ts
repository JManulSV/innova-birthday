/**
 * Tests for the greeting error messages and the greeting file name (SPEC 07, step 3).
 */
import { describe, expect, it } from "vitest";
import {
  greetingErrorMessage,
  greetingFileName,
  type GreetingError,
} from "./greeting-error";

describe("greetingErrorMessage", () => {
  it.each([
    [
      "client-inactive",
      "El cliente está inactivo. Reactívalo para generar su felicitación.",
    ],
    [
      "no-template",
      "No hay una plantilla activa para este cliente en su empresa interna.",
    ],
    [
      "no-texts",
      "La plantilla de este cliente todavía no tiene textos configurados.",
    ],
    [
      "name-too-long",
      "El nombre no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño.",
    ],
    [
      "birthday-too-long",
      "La fecha de cumpleaños no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño.",
    ],
    [
      "unsupported-characters",
      "El nombre tiene caracteres que la fuente de la plantilla no puede mostrar.",
    ],
    [
      "background-missing",
      "No se encontró la imagen de fondo de la plantilla. Vuelve a subirla.",
    ],
  ] as [GreetingError, string][])(
    "gives the message of %s",
    (error, message) => {
      expect(greetingErrorMessage(error)).toBe(message);
    },
  );
});

describe("greetingFileName", () => {
  it("removes accents and joins words with hyphens", () => {
    expect(greetingFileName("José Muñoz")).toBe("felicitacion-jose-munoz.jpg");
  });

  it("lowercases the name", () => {
    expect(greetingFileName("MARÍA LÓPEZ")).toBe(
      "felicitacion-maria-lopez.jpg",
    );
  });

  it("handles ñ, ü and other accents", () => {
    expect(greetingFileName("Ángel Ñúñez Güemes")).toBe(
      "felicitacion-angel-nunez-guemes.jpg",
    );
  });

  it("collapses extra spaces and punctuation", () => {
    expect(greetingFileName("  Ana  María, de la  Cruz ")).toBe(
      "felicitacion-ana-maria-de-la-cruz.jpg",
    );
  });

  it("falls back to felicitacion.jpg when the name has no Latin letters", () => {
    expect(greetingFileName("李")).toBe("felicitacion.jpg");
  });
});
