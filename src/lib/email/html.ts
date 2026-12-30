/**
 * HTML helpers shared by every email.
 *
 * @see SPEC 10, "Emails"
 */

/**
 * Escapes the characters that have a meaning in HTML, so a name with `<` or
 * `&` is shown as written.
 *
 * @param value - Raw text.
 * @returns The text, safe to put inside HTML.
 */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
