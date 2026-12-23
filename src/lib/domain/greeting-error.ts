/**
 * Reasons why a greeting cannot be made, the Spanish message of each one, and
 * the name of the downloaded file. Pure functions.
 *
 * @see SPEC 07, "Domain functions" and "Interface text"
 */

/** Why a greeting cannot be made. */
export type GreetingError =
  | "client-inactive"
  | "no-template"
  | "no-texts"
  | "name-too-long"
  | "birthday-too-long"
  | "unsupported-characters"
  | "background-missing";

const GREETING_ERROR_MESSAGES: Record<GreetingError, string> = {
  "client-inactive":
    "El cliente está inactivo. Reactívalo para generar su felicitación.",
  "no-template":
    "No hay una plantilla activa para este cliente en su empresa interna.",
  "no-texts":
    "La plantilla de este cliente todavía no tiene textos configurados.",
  "name-too-long":
    "El nombre no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño.",
  "birthday-too-long":
    "La fecha de cumpleaños no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño.",
  "unsupported-characters":
    "El nombre tiene caracteres que la fuente de la plantilla no puede mostrar.",
  "background-missing":
    "No se encontró la imagen de fondo de la plantilla. Vuelve a subirla.",
};

/**
 * Returns the message shown to the user for a greeting error.
 *
 * @param error - The reason the greeting cannot be made.
 * @returns The Spanish message, without technical detail.
 * @see SPEC 07, "Interface text"
 */
export function greetingErrorMessage(error: GreetingError): string {
  return GREETING_ERROR_MESSAGES[error];
}

/**
 * Builds the name of the downloaded greeting: lowercase, without accents,
 * words joined by hyphens. Without letters or digits, the name is just
 * `felicitacion.jpg`.
 *
 * @param fullName - The client's full name, as stored.
 * @returns The file name, such as `felicitacion-jose-munoz.jpg`.
 * @example
 * greetingFileName("José Muñoz") // "felicitacion-jose-munoz.jpg"
 * @see SPEC 07, "Domain functions"
 */
export function greetingFileName(fullName: string): string {
  const slug = fullName
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug ? `felicitacion-${slug}.jpg` : "felicitacion.jpg";
}
