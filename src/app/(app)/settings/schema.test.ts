/**
 * Tests for the Ajustes form schema (SPEC 09, step 3).
 */
import { describe, expect, it } from "vitest";

import { settingsSchema } from "./schema";

/**
 * Parses an email and returns the first message when it fails.
 *
 * @param notifyEmail - The raw value typed in the form.
 * @returns The Spanish message, or `null` when the value is accepted.
 */
function messageFor(notifyEmail: string): string | null {
  const result = settingsSchema.safeParse({ notifyEmail });
  return result.success ? null : result.error.issues[0].message;
}

describe("settingsSchema", () => {
  it("trims the surrounding spaces of the email", () => {
    expect(
      settingsSchema.parse({ notifyEmail: "  destinatario@example.com  " }),
    ).toEqual({ notifyEmail: "destinatario@example.com" });
  });

  it("accepts a valid email", () => {
    expect(messageFor("destinatario@example.com")).toBeNull();
  });

  it("rejects an empty value with the format message", () => {
    expect(messageFor("")).toBe("Escribe un correo válido.");
  });

  it("rejects a value that is only spaces, as empty", () => {
    expect(messageFor("   ")).toBe("Escribe un correo válido.");
  });

  it("rejects an email without @ with the format message", () => {
    expect(messageFor("destinatario.example.com")).toBe(
      "Escribe un correo válido.",
    );
  });

  it("accepts an email of exactly 254 characters", () => {
    // 64 + "@" + three labels of 60 with dots + "ee" + ".com" = 254.
    const email = `${"a".repeat(64)}@${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.ee.com`;
    expect(email).toHaveLength(254);
    expect(messageFor(email)).toBeNull();
  });

  it("rejects an email of 255 characters with the length message", () => {
    const email = `${"a".repeat(255 - "@x.com".length)}@x.com`;
    expect(email).toHaveLength(255);
    expect(messageFor(email)).toBe(
      "El correo no puede pasar de 254 caracteres.",
    );
  });
});
