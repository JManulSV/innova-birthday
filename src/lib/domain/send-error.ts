/**
 * Turns the error stored in `email_log.error` into the Spanish cause shown in
 * Historial. Pure function. The original error is never shown to the user.
 *
 * @see SPEC 11, "Cause of a failure"
 */

/** Text for an error that no rule recognizes, or a row with no error. */
const UNKNOWN_CAUSE = "No se pudo identificar la causa.";

/** Error names that always mean the Resend API key is not usable. */
const KEY_ERROR_NAMES = new Set([
  "missing_api_key",
  "invalid_api_key",
  "restricted_api_key",
  "suspended_api_key",
]);

/**
 * Splits `name: message` as the send code stores it. An error with no colon
 * is all name, with an empty message.
 *
 * @param error - The stored error text.
 * @returns The lowercase name and the lowercase message.
 */
function splitError(error: string): { name: string; message: string } {
  const colon = error.indexOf(":");
  if (colon === -1) return { name: error.trim().toLowerCase(), message: "" };
  return {
    name: error.slice(0, colon).trim().toLowerCase(),
    message: error
      .slice(colon + 1)
      .trim()
      .toLowerCase(),
  };
}

/**
 * Spanish cause of a failed send. The rules are checked in order, and the
 * name and the message are read without regard to upper or lower case, since
 * the name alone does not tell some causes apart.
 *
 * @param error - The `error` of the send log row, or `null` for a row without one.
 * @returns The cause in Spanish. Unknown errors get a general text.
 * @example
 * sendErrorMessage("daily_quota_exceeded: You have reached the daily limit.")
 * // "Se alcanzó el límite diario de correos."
 * @see SPEC 11, "Cause of a failure"
 */
export function sendErrorMessage(error: string | null): string {
  if (error === null) return UNKNOWN_CAUSE;

  const { name, message } = splitError(error);

  if (name === "validation_error" && message.includes("testing emails"))
    return "El destinatario no es el correo de la cuenta de Resend. Revísalo en Ajustes.";
  if (
    KEY_ERROR_NAMES.has(name) ||
    (name === "validation_error" && message.includes("api key"))
  )
    return "La clave de Resend no es válida o no está activa.";
  if (name === "daily_quota_exceeded")
    return "Se alcanzó el límite diario de correos.";
  if (name === "monthly_quota_exceeded")
    return "Se alcanzó el límite mensual de correos.";
  if (name === "rate_limit_exceeded")
    return "Se enviaron demasiados correos al mismo tiempo.";
  if (name === "application_error" && message.includes("unable to fetch data"))
    return "No se pudo conectar con Resend.";
  if (
    name === "application_error" ||
    name === "internal_server_error" ||
    name === "service_unavailable"
  )
    return "Resend tuvo un problema temporal.";

  return UNKNOWN_CAUSE;
}
