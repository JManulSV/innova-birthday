/**
 * Text of a greeting: the birthday text in Spanish and the fit rule that
 * decides the size and lines of a text inside its box. Pure functions: the
 * width is measured by a function passed in by the caller.
 *
 * @see BR-05 (February 29)
 * @see SPEC 07, "Domain functions" and "Fit rule"
 */
import type { TextSettings } from "./template-config";

/** The smallest size of a text, as a share of its configured size. */
export const MIN_SIZE_RATIO = 0.6;

/** Share of `maxWidth` that the text may use, to cover small measuring differences. */
export const FIT_MARGIN = 0.97;

/** Spanish month names, from January (index 0). */
export const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/**
 * Result of fitting a text in its box: one line at some size, or two lines at
 * the minimum size. `{ ok: false }` when the text does not fit even so.
 */
export type FitResult =
  { ok: true; lines: string[]; size: number } | { ok: false };

/**
 * Writes the birthday text of a greeting: the day and the month of the birth
 * date, then the year of the greeting (never the birth year). The day has no
 * leading zero.
 *
 * @param birthDate - The birth date as stored (`YYYY-MM-DD`).
 * @param year - The year of the greeting: the current year in America/Mexico_City.
 * @returns The text in Spanish, such as "9 de diciembre de 2026".
 * @example
 * formatBirthday("1990-12-09", 2026) // "9 de diciembre de 2026"
 * formatBirthday("1992-02-29", 2026) // "29 de febrero de 2026"
 * @see BR-05
 * @see SPEC 07, "Birthday text"
 */
export function formatBirthday(birthDate: string, year: number): string {
  const [, month, day] = birthDate.split("-");
  return `${Number(day)} de ${MONTHS[Number(month) - 1]} de ${year}`;
}

/**
 * Finds the split of the words into two lines that makes the wider line as
 * narrow as possible. Returns `null` when there is no space to split at.
 *
 * @param words - The words of the text, in order.
 * @param size - The size at which the lines are measured.
 * @param measure - Measures the width of a text at a size.
 * @returns The two lines, or `null` when the text has one word.
 */
function narrowestSplit(
  words: string[],
  size: number,
  measure: (text: string, size: number) => number,
): [string, string] | null {
  let best: { lines: [string, string]; width: number } | null = null;

  for (let index = 1; index < words.length; index++) {
    const lines: [string, string] = [
      words.slice(0, index).join(" "),
      words.slice(index).join(" "),
    ];
    const width = Math.max(measure(lines[0], size), measure(lines[1], size));
    if (best === null || width < best.width) {
      best = { lines, width };
    }
  }

  return best?.lines ?? null;
}

/**
 * Prepares a text as it is drawn: extra spaces collapsed, and uppercased with
 * the Spanish (Mexico) rules when the setting asks for it. `fitText` and the
 * character check both use it, so they see the same characters.
 *
 * @param text - The text as captured (a name or a birthday).
 * @param settings - The setting of the text; only `uppercase` is used.
 * @returns The text that will be drawn.
 * @see SPEC 07, "Fit rule"
 */
export function normalizeText(
  text: string,
  settings: Pick<TextSettings, "uppercase">,
): string {
  const normalized = text.trim().replace(/\s+/g, " ");
  return settings.uppercase
    ? normalized.toLocaleUpperCase("es-MX")
    : normalized;
}

/**
 * Fits a text in the box of its setting. The text is never cut:
 * 1. It uses the largest whole size, down to the minimum size, at which it fits on one line.
 * 2. If none fits, it uses the minimum size on two lines, split at the space that makes the wider line narrowest.
 * 3. If two lines do not fit, or there is no space to split at, the result is `{ ok: false }`.
 *
 * Collapses extra spaces and, when the setting asks for it, uppercases the text
 * with the Spanish (Mexico) rules before measuring.
 *
 * @param text - The text to fit, as captured (a name or a birthday).
 * @param settings - The setting of the text: size, maximum width and uppercase.
 * @param measure - Returns the width in pixels of a text at a size.
 * @returns The lines and the size to draw, or `{ ok: false }`.
 * @example
 * fitText("María López", settings, measure) // { ok: true, lines: ["MARÍA LÓPEZ"], size: 48 }
 * @see SPEC 07, "Fit rule"
 */
export function fitText(
  text: string,
  settings: TextSettings,
  measure: (text: string, size: number) => number,
): FitResult {
  const content = normalizeText(text, settings);
  const usable = settings.maxWidth * FIT_MARGIN;
  const minSize = Math.ceil(settings.size * MIN_SIZE_RATIO);

  for (let size = settings.size; size >= minSize; size--) {
    if (measure(content, size) <= usable) {
      return { ok: true, lines: [content], size };
    }
  }

  const lines = narrowestSplit(content.split(" "), minSize, measure);
  if (
    lines &&
    Math.max(measure(lines[0], minSize), measure(lines[1], minSize)) <= usable
  ) {
    return { ok: true, lines, size: minSize };
  }

  return { ok: false };
}
