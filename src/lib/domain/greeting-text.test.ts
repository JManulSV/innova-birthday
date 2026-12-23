/**
 * Tests for the birthday text and the fit rule of a greeting (SPEC 07, step 3).
 */
import { describe, expect, it } from "vitest";
import {
  fitText,
  formatBirthday,
  normalizeText,
  type FitResult,
} from "./greeting-text";
import type { TextSettings } from "./template-config";

/** A fake measure: every character is half the size wide. */
const measure = (text: string, size: number) => text.length * size * 0.5;

function settings(overrides: Partial<TextSettings> = {}): TextSettings {
  return {
    font: "montserrat-bold",
    size: 48,
    color: "#1f2937",
    uppercase: false,
    centerX: 850,
    centerY: 550,
    maxWidth: 800,
    ...overrides,
  };
}

describe("formatBirthday", () => {
  it("writes the day, the month and the year of the greeting", () => {
    expect(formatBirthday("1990-12-09", 2026)).toBe("9 de diciembre de 2026");
    expect(formatBirthday("1985-09-30", 2026)).toBe("30 de septiembre de 2026");
  });

  it("never uses the birth year", () => {
    expect(formatBirthday("1950-03-01", 2026)).toBe("1 de marzo de 2026");
  });

  it("writes February 29 as 29 de febrero, followed by the greeting year", () => {
    expect(formatBirthday("1992-02-29", 2026)).toBe("29 de febrero de 2026");
    expect(formatBirthday("1992-02-29", 2028)).toBe("29 de febrero de 2028");
  });

  it("writes each month name", () => {
    const months = [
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
    months.forEach((month, index) => {
      const mm = String(index + 1).padStart(2, "0");
      expect(formatBirthday(`2000-${mm}-15`, 2026)).toBe(
        `15 de ${month} de 2026`,
      );
    });
  });
});

describe("fitText", () => {
  it("fits at the full size when the text is short enough", () => {
    // "Ana" is 3 × 48 × 0.5 = 72 pixels, well inside 800 × 0.97.
    expect(fitText("Ana", settings(), measure)).toEqual({
      ok: true,
      lines: ["Ana"],
      size: 48,
    });
  });

  it("reduces the size to the largest whole size that fits", () => {
    // At 48 the 40 letters need 960 pixels. The usable width is 776.
    // 40 × s × 0.5 ≤ 776 gives s ≤ 38.8, so the largest whole size is 38.
    const text = "a".repeat(40);
    expect(fitText(text, settings(), measure)).toEqual({
      ok: true,
      lines: [text],
      size: 38,
    });
  });

  it("never goes under 60% of the configured size", () => {
    // Minimum is ceil(48 × 0.6) = 29. At 25 the 60 letters would fit in 776
    // (60 × 25 × 0.5 = 750), but the rule stops at 29, so the text does not fit.
    expect(fitText("a".repeat(60), settings(), measure)).toEqual({ ok: false });
  });

  it("uses the minimum size on two lines when one line does not fit", () => {
    // Two words of 30 letters: one line at the minimum needs 61 × 29 × 0.5 = 884.5,
    // more than 776. Each line needs 30 × 29 × 0.5 = 435, which fits.
    const text = `${"a".repeat(30)} ${"b".repeat(30)}`;
    expect(fitText(text, settings(), measure)).toEqual({
      ok: true,
      lines: ["a".repeat(30), "b".repeat(30)],
      size: 29,
    });
  });

  it("splits at the space that makes the wider line as narrow as possible", () => {
    // Words: 20 letters, 2 letters, 23 letters. Narrowest split is "A B" | "C":
    // widest line 23 letters, against 26 letters for "A" | "B C".
    const text = `${"a".repeat(20)} bb ${"c".repeat(23)}`;
    const maxWidth = 400; // usable 388: one line does not fit, two lines do.
    const result = fitText(text, settings({ maxWidth }), measure);
    expect(result).toEqual({
      ok: true,
      lines: [`${"a".repeat(20)} bb`, "c".repeat(23)],
      size: 29,
    });
  });

  it("does not fit when two lines are still too wide", () => {
    // Each 40-letter word needs 40 × 29 × 0.5 = 580 pixels, more than 388.
    const text = `${"a".repeat(40)} ${"b".repeat(40)}`;
    expect(fitText(text, settings({ maxWidth: 400 }), measure)).toEqual({
      ok: false,
    });
  });

  it("does not fit one long word, because there is no space to split at", () => {
    expect(
      fitText("a".repeat(100), settings({ maxWidth: 400 }), measure),
    ).toEqual({
      ok: false,
    });
  });

  it("uppercases the text with Spanish rules before measuring when asked", () => {
    const measured: string[] = [];
    const recorder = (text: string, size: number) => {
      measured.push(text);
      return measure(text, size);
    };
    const result = fitText(
      "María López",
      settings({ uppercase: true }),
      recorder,
    );
    expect(result).toEqual({ ok: true, lines: ["MARÍA LÓPEZ"], size: 48 });
    expect(measured[0]).toBe("MARÍA LÓPEZ");
  });

  it("keeps the text as captured when uppercase is off", () => {
    expect(fitText("María López", settings(), measure)).toEqual({
      ok: true,
      lines: ["María López"],
      size: 48,
    });
  });

  it("uppercases the birthday text too", () => {
    const result: FitResult = fitText(
      "30 de septiembre",
      settings({ uppercase: true }),
      measure,
    );
    expect(result).toEqual({ ok: true, lines: ["30 DE SEPTIEMBRE"], size: 48 });
  });

  it("collapses extra spaces", () => {
    expect(fitText("  María   López ", settings(), measure)).toEqual({
      ok: true,
      lines: ["María López"],
      size: 48,
    });
  });
});

describe("normalizeText", () => {
  it("collapses spaces and trims the text", () => {
    expect(normalizeText("  María   López ", { uppercase: false })).toBe(
      "María López",
    );
  });

  it("uppercases with the Spanish (Mexico) rules when asked", () => {
    expect(normalizeText("ángel", { uppercase: true })).toBe("ÁNGEL");
  });
});

describe("uppercase birthday text", () => {
  it("uppercases the whole birthday text, as on the Textos page criterion", () => {
    const birthday = formatBirthday("1990-09-30", 2026);
    expect(normalizeText(birthday, { uppercase: true })).toBe(
      "30 DE SEPTIEMBRE DE 2026",
    );
    expect(normalizeText(birthday, { uppercase: false })).toBe(
      "30 de septiembre de 2026",
    );
  });
});
