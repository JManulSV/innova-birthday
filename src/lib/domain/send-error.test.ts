/**
 * Tests for the Spanish cause of a failed send (SPEC 11, step 2). One case per
 * row of the cause table, plus the edge cases of the parsing.
 */
import { describe, expect, it } from "vitest";
import { sendErrorMessage } from "./send-error";

const TESTING =
  "El destinatario no es el correo de la cuenta de Resend. Revísalo en Ajustes.";
const KEY = "La clave de Resend no es válida o no está activa.";
const DAILY = "Se alcanzó el límite diario de correos.";
const MONTHLY = "Se alcanzó el límite mensual de correos.";
const RATE = "Se enviaron demasiados correos al mismo tiempo.";
const CONNECT = "No se pudo conectar con Resend.";
const TEMPORARY = "Resend tuvo un problema temporal.";
const UNKNOWN = "No se pudo identificar la causa.";

describe("sendErrorMessage", () => {
  it.each([
    [
      "validation_error: You can only send testing emails to your own address.",
      TESTING,
    ],
    ["validation_error: API key is invalid.", KEY],
    ["missing_api_key: Missing API key in the request.", KEY],
    ["invalid_api_key: Invalid API key.", KEY],
    ["restricted_api_key: This API key has restricted permissions.", KEY],
    ["suspended_api_key: This API key is suspended.", KEY],
    ["daily_quota_exceeded: You have reached the daily limit.", DAILY],
    ["monthly_quota_exceeded: You have reached the monthly limit.", MONTHLY],
    ["rate_limit_exceeded: Too many requests.", RATE],
    [
      "application_error: Unable to fetch data. The request could not be resolved.",
      CONNECT,
    ],
    ["application_error: Something went wrong.", TEMPORARY],
    ["internal_server_error: An unexpected error occurred.", TEMPORARY],
    ["service_unavailable: Service is temporarily unavailable.", TEMPORARY],
  ])("explains %s", (error, expected) => {
    expect(sendErrorMessage(error)).toBe(expected);
  });

  it("reads the name and the message without regard to case", () => {
    expect(sendErrorMessage("VALIDATION_ERROR: testing EMAILS only")).toBe(
      TESTING,
    );
    expect(sendErrorMessage("Validation_Error: The API KEY is wrong.")).toBe(
      KEY,
    );
    expect(sendErrorMessage("Daily_Quota_Exceeded: limit")).toBe(DAILY);
  });

  it("tells validation errors apart by their message", () => {
    expect(sendErrorMessage("validation_error: Invalid email field.")).toBe(
      UNKNOWN,
    );
  });

  it("tells application errors apart by their message", () => {
    expect(
      sendErrorMessage("application_error: Unable to fetch data. Retry."),
    ).toBe(CONNECT);
  });

  it("reads an error with no colon as its name alone", () => {
    expect(sendErrorMessage("rate_limit_exceeded")).toBe(RATE);
    expect(sendErrorMessage("something_new")).toBe(UNKNOWN);
  });

  it("explains an error with an empty message", () => {
    expect(sendErrorMessage("daily_quota_exceeded:")).toBe(DAILY);
  });

  it("gives the general text for an unknown name", () => {
    expect(sendErrorMessage("brand_new_error: Something new happened.")).toBe(
      UNKNOWN,
    );
  });

  it("gives the general text for null", () => {
    expect(sendErrorMessage(null)).toBe(UNKNOWN);
  });

  it("never returns the original error text", () => {
    const message = sendErrorMessage(
      "rate_limit_exceeded: Too many requests for maria@example.com",
    );
    expect(message).not.toContain("maria@example.com");
    expect(message).not.toContain("Too many requests");
  });
});
