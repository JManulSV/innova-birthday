/**
 * Tests for the greeting fonts: every font has the characters of Spanish and
 * of the names the app must accept, and missing characters are detected
 * (SPEC 07, step 4).
 */
import { describe, expect, it, vi } from "vitest";
import { FONT_IDS } from "@/lib/domain/template-config";
import { hasEveryCharacter, measureText } from "./fonts";

vi.mock("server-only", () => ({}));

/** Letters that every font must have (SPEC 07, step 4). */
const REQUIRED = "ÁÉÍÓÚÜÑáéíóúüñŁłŠšŽžČčŞşĞğİ";

describe("font files", () => {
  it.each(FONT_IDS)("%s has every required letter", async (font) => {
    expect(await hasEveryCharacter(font, REQUIRED)).toBe(true);
  });

  it.each(FONT_IDS)("%s does not have a Chinese character", async (font) => {
    expect(await hasEveryCharacter(font, "李")).toBe(false);
  });

  it("detects one missing character in a longer name", async () => {
    expect(await hasEveryCharacter("montserrat-bold", "María López 李")).toBe(
      false,
    );
  });

  it("accepts a name with spaces and accents", async () => {
    expect(await hasEveryCharacter("raleway-bold", "José Muñoz Ñúñez")).toBe(
      true,
    );
  });
});

describe("measureText", () => {
  it("measures a longer text wider than a shorter one", async () => {
    const short = await measureText("montserrat-bold", "Ana", 48);
    const long = await measureText("montserrat-bold", "María Fernanda", 48);
    expect(long).toBeGreaterThan(short);
  });

  it("grows with the size", async () => {
    const small = await measureText("raleway-bold", "Ana", 24);
    const large = await measureText("raleway-bold", "Ana", 48);
    expect(large).toBeCloseTo(small * 2, 0);
  });

  it("measures a width in pixels that is positive for a real text", async () => {
    expect(await measureText("square-peg", "Ana", 140)).toBeGreaterThan(0);
  });
});
