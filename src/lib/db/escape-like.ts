/**
 * Escapes the text of a search for `ilike`. Shared by every list that searches
 * by name. Pure function.
 *
 * @see SPEC 02, "Data access"
 * @see SPEC 11, "Data access"
 */

/**
 * Escapes the LIKE wildcards (`%`, `_`) and the escape character itself, so
 * the search term matches literally.
 *
 * @param term - Raw text typed by the user.
 * @returns The term, ready to use inside `ilike`.
 * @example
 * escapeLike("100%") // "100\\%"
 */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}
