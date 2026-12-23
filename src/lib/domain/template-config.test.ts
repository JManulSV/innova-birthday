/**
 * Tests for the text settings of a greeting template (SPEC 07, step 2).
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_TEMPLATE_CONFIG,
  parseTemplateConfig,
  templateConfigSchema,
  textSettingsSchema,
  type TextSettings,
} from "./template-config";

const VALID: TextSettings = {
  font: "montserrat-bold",
  size: 48,
  color: "#1f2937",
  uppercase: false,
  centerX: 850,
  centerY: 550,
  maxWidth: 800,
};

/** Returns the error messages of a settings object, or an empty list when valid. */
function errorsOf(settings: unknown): string[] {
  const result = textSettingsSchema.safeParse(settings);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.message);
}

describe("textSettingsSchema", () => {
  it("accepts valid settings", () => {
    expect(textSettingsSchema.safeParse(VALID).success).toBe(true);
  });

  it("rejects an unknown font", () => {
    expect(errorsOf({ ...VALID, font: "arial" })).toEqual([
      "Elige una fuente.",
    ]);
  });

  it.each([
    ["size", 15],
    ["size", 201],
    ["size", 47.5],
    ["centerX", -1],
    ["centerX", 1701],
    ["centerY", -1],
    ["centerY", 1101],
    ["maxWidth", 99],
    ["maxWidth", 1701],
  ] as const)("rejects %s = %s", (field, value) => {
    const issues = textSettingsSchema.safeParse({ ...VALID, [field]: value });
    expect(issues.success).toBe(false);
  });

  it("accepts the limits of each number", () => {
    expect(
      textSettingsSchema.safeParse({
        ...VALID,
        size: 16,
        centerX: 850,
        centerY: 0,
        maxWidth: 100,
      }).success,
    ).toBe(true);
    expect(
      textSettingsSchema.safeParse({
        ...VALID,
        size: 200,
        centerY: 1100,
        centerX: 1700 - 50,
        maxWidth: 100,
      }).success,
    ).toBe(true);
  });

  it.each(["#004aad", "#004AAD"])("accepts the color %s", (color) => {
    expect(textSettingsSchema.safeParse({ ...VALID, color }).success).toBe(
      true,
    );
  });

  it.each(["004aad", "#04a", "#004aadz", "red"])(
    "rejects the color %s",
    (color) => {
      expect(errorsOf({ ...VALID, color })).toEqual([
        "Escribe un color como #004aad.",
      ]);
    },
  );

  it("rejects a text box that starts before the image", () => {
    // 100 - 400 = -300 is outside the image.
    expect(errorsOf({ ...VALID, centerX: 100, maxWidth: 800 })).toEqual([
      "El texto se sale de la imagen: reduce el ancho máximo o mueve el centro.",
    ]);
  });

  it("rejects a text box that ends after the image", () => {
    // 1650 + 400 = 2050 is outside the image.
    expect(errorsOf({ ...VALID, centerX: 1650, maxWidth: 800 })).toEqual([
      "El texto se sale de la imagen: reduce el ancho máximo o mueve el centro.",
    ]);
  });

  it("accepts a text box that touches the edges exactly", () => {
    expect(
      textSettingsSchema.safeParse({ ...VALID, centerX: 400, maxWidth: 800 })
        .success,
    ).toBe(true);
    expect(
      textSettingsSchema.safeParse({ ...VALID, centerX: 1300, maxWidth: 800 })
        .success,
    ).toBe(true);
  });
});

describe("templateConfigSchema", () => {
  it("accepts the initial values of the form", () => {
    expect(
      templateConfigSchema.safeParse(DEFAULT_TEMPLATE_CONFIG).success,
    ).toBe(true);
  });

  it("rejects a config without the birthday text", () => {
    expect(templateConfigSchema.safeParse({ name: VALID }).success).toBe(false);
  });
});

describe("starting values of the three real designs", () => {
  const designs: TextSettings[] = [
    // Innova
    {
      font: "raleway-bold",
      size: 44,
      color: "#004aad",
      uppercase: false,
      centerX: 1283,
      centerY: 512,
      maxWidth: 700,
    },
    {
      font: "raleway-bold",
      size: 44,
      color: "#004aad",
      uppercase: false,
      centerX: 1272,
      centerY: 926,
      maxWidth: 500,
    },
    // Defentia
    {
      font: "montserrat-bold",
      size: 54,
      color: "#882c54",
      uppercase: true,
      centerX: 573,
      centerY: 717,
      maxWidth: 720,
    },
    {
      font: "montserrat-medium",
      size: 42,
      color: "#882c54",
      uppercase: true,
      centerX: 573,
      centerY: 841,
      maxWidth: 600,
    },
    // TPVs
    {
      font: "square-peg",
      size: 140,
      color: "#a91420",
      uppercase: false,
      centerX: 795,
      centerY: 345,
      maxWidth: 700,
    },
    {
      font: "montserrat-bold",
      size: 44,
      color: "#c92832",
      uppercase: true,
      centerX: 752,
      centerY: 487,
      maxWidth: 500,
    },
  ];

  it.each(designs.map((design, index) => [index, design] as const))(
    "design text %i is valid",
    (_index, design) => {
      expect(textSettingsSchema.safeParse(design).success).toBe(true);
    },
  );
});

describe("parseTemplateConfig", () => {
  it("returns null when the config is missing", () => {
    expect(parseTemplateConfig(null)).toBeNull();
    expect(parseTemplateConfig(undefined)).toBeNull();
  });

  it("returns null for a JSON array or a scalar", () => {
    expect(parseTemplateConfig([1, 2])).toBeNull();
    expect(parseTemplateConfig("texts")).toBeNull();
  });

  it("returns null for a stored value that fails the schema", () => {
    const stored = {
      name: { ...VALID, size: 500 },
      birthday: VALID,
    };
    expect(parseTemplateConfig(stored)).toBeNull();
  });

  it("returns the settings of a valid stored value", () => {
    const stored = { name: VALID, birthday: VALID };
    expect(parseTemplateConfig(stored)).toEqual(stored);
  });
});
