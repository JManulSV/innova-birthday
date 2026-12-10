/**
 * Tests for the login form schema (spec 01, step 3).
 */
import { describe, expect, it } from "vitest";

import { loginSchema } from "./schema";

describe("loginSchema", () => {
  it("accepts a valid email and password", () => {
    const result = loginSchema.safeParse({
      email: "admin@example.com",
      password: "password123",
    });

    expect(result.success).toBe(true);
  });

  it("rejects an invalid email with the Spanish message", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "password123",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues).toMatchObject([
      { path: ["email"], message: "Escribe un correo válido." },
    ]);
  });

  it("rejects an empty password with the Spanish message", () => {
    const result = loginSchema.safeParse({
      email: "admin@example.com",
      password: "",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues).toMatchObject([
      { path: ["password"], message: "Escribe tu contraseña." },
    ]);
  });

  it("trims spaces around the email", () => {
    const result = loginSchema.safeParse({
      email: "  admin@example.com  ",
      password: "password123",
    });

    expect(result.data?.email).toBe("admin@example.com");
  });
});
