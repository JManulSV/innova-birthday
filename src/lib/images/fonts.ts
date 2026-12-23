/**
 * The four fonts of the greeting texts. Reads each font file once, keeps it in
 * memory, and answers the two questions the image code needs: how wide a text
 * is and whether the font has every character of a text.
 *
 * Server only. The font files are read from `src/lib/images/fonts`, which
 * `next.config.ts` includes in the server functions (`outputFileTracingIncludes`).
 * Client names never reach a font service: missing characters are checked here
 * before anything is drawn (SPEC 07, "Fonts and rendering").
 *
 * @see SPEC 07, "Fonts and rendering"
 */
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import opentype from "opentype.js";
import type { FontId } from "@/lib/domain/template-config";

/** File name of each font, inside `src/lib/images/fonts`. */
const FONT_FILES: Record<FontId, string> = {
  "raleway-bold": "raleway-bold.ttf",
  "montserrat-medium": "montserrat-medium.ttf",
  "montserrat-bold": "montserrat-bold.ttf",
  "square-peg": "square-peg.ttf",
};

/** Folder with the font files, relative to the project root. */
const FONTS_DIR = path.join(process.cwd(), "src", "lib", "images", "fonts");

const fontDataCache = new Map<FontId, Promise<Buffer>>();
const parsedFontCache = new Map<FontId, Promise<opentype.Font>>();

/**
 * Reads the font file of a font, once. A failed read is not kept, so the next
 * call tries again.
 *
 * @param font - The font to read.
 * @returns The bytes of the `.ttf` file.
 */
export function getFontData(font: FontId): Promise<Buffer> {
  let data = fontDataCache.get(font);
  if (!data) {
    data = readFile(path.join(FONTS_DIR, FONT_FILES[font]));
    fontDataCache.set(font, data);
    data.catch(() => fontDataCache.delete(font));
  }
  return data;
}

/**
 * Parses a font for measuring and checking characters, once.
 *
 * @param font - The font to load.
 * @returns The parsed font from `opentype.js`.
 */
export function loadFont(font: FontId): Promise<opentype.Font> {
  let parsed = parsedFontCache.get(font);
  if (!parsed) {
    parsed = getFontData(font).then((data) => {
      const bytes = data.buffer.slice(
        data.byteOffset,
        data.byteOffset + data.byteLength,
      );
      return opentype.parse(bytes as ArrayBuffer);
    });
    parsedFontCache.set(font, parsed);
    parsed.catch(() => parsedFontCache.delete(font));
  }
  return parsed;
}

/**
 * Measures the width of a text in a font. The width is the sum of the glyph
 * advances, adjusted by the font's kerning, in pixels at that size.
 *
 * @param font - The font of the text.
 * @param text - The text to measure.
 * @param size - The font size in pixels.
 * @returns The width in pixels.
 * @see SPEC 07, "Fonts and rendering"
 */
export async function measureText(
  font: FontId,
  text: string,
  size: number,
): Promise<number> {
  const parsed = await loadFont(font);
  return parsed.getAdvanceWidth(text, size);
}

/**
 * Checks that the font has a glyph for every character of a text. Used before
 * drawing, so `next/og` never looks for a missing character in another font.
 *
 * @param font - The font of the text.
 * @param text - The text to check, such as a client's name.
 * @returns `true` when every character has a glyph in the font.
 * @see SPEC 07, "Fonts and rendering"
 */
export async function hasEveryCharacter(
  font: FontId,
  text: string,
): Promise<boolean> {
  const parsed = await loadFont(font);
  return Array.from(text).every(
    (character) => parsed.charToGlyphIndex(character) !== 0,
  );
}
