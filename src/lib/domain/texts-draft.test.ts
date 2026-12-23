/**
 * Tests for the Textos form draft (SPEC 07, "Textos page").
 */
import { describe, expect, it } from "vitest";
import { configFromDraft, draftFromConfig, fieldKey } from "./texts-draft";
import {
  DEFAULT_TEMPLATE_CONFIG,
  templateConfigSchema,
} from "./template-config";

describe("draftFromConfig and configFromDraft", () => {
  it("keeps every value when going to the form and back", () => {
    const draft = draftFromConfig(DEFAULT_TEMPLATE_CONFIG);
    expect(configFromDraft(draft)).toEqual(DEFAULT_TEMPLATE_CONFIG);
  });

  it("shows numbers as text", () => {
    expect(draftFromConfig(DEFAULT_TEMPLATE_CONFIG).name.size).toBe("48");
  });

  it("turns a blank number into NaN, so the schema rejects it", () => {
    const draft = draftFromConfig(DEFAULT_TEMPLATE_CONFIG);
    draft.name.size = "  ";

    const result = templateConfigSchema.safeParse(configFromDraft(draft));
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0].path).toEqual(["name", "size"]);
    expect(result.error.issues[0].message).toBe(
      "Escribe un número entero entre 16 y 200.",
    );
  });
});

describe("fieldKey", () => {
  it("joins the path of an issue with dots", () => {
    expect(fieldKey(["birthday", "centerX"])).toBe("birthday.centerX");
  });
});
