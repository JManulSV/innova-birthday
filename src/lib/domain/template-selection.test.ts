/**
 * Tests for the template selection of a client (BR-06, SPEC 07, step 2).
 */
import { describe, expect, it } from "vitest";
import {
  selectTemplate,
  templateWarning,
  type Gender,
} from "./template-selection";
import { DEFAULT_TEMPLATE_CONFIG } from "./template-config";
import type { Audience } from "./template-audience";

type FakeTemplate = { audience: Audience; id: string };

const FEMALE: FakeTemplate = { audience: "female", id: "female" };
const MALE: FakeTemplate = { audience: "male", id: "male" };
const UNIVERSAL: FakeTemplate = { audience: "universal", id: "universal" };

describe("selectTemplate (BR-06 table)", () => {
  it.each([
    [
      "female client, female and male templates",
      "female" as Gender,
      [FEMALE, MALE],
      "female",
    ],
    [
      "male client, universal template only",
      "male" as Gender,
      [UNIVERSAL],
      "universal",
    ],
    [
      "unspecified client, all three templates",
      "unspecified" as Gender,
      [FEMALE, MALE, UNIVERSAL],
      "universal",
    ],
    [
      "unspecified client, female and male templates",
      "unspecified" as Gender,
      [FEMALE, MALE],
      null,
    ],
    ["female client, no templates", "female" as Gender, [], null],
  ])("%s", (_name, gender, templates, expected) => {
    const selected = selectTemplate(gender, templates);
    expect(selected?.id ?? null).toBe(expected);
  });
});

describe("selectTemplate", () => {
  it("uses the audience of a male client when it exists", () => {
    expect(selectTemplate("male", [UNIVERSAL, MALE])).toBe(MALE);
  });

  it("falls back to the universal template for a female client", () => {
    expect(selectTemplate("female", [MALE, UNIVERSAL])).toBe(UNIVERSAL);
  });

  it("does not use the male template for a female client", () => {
    expect(selectTemplate("female", [MALE])).toBeNull();
  });

  it("does not use the female template for a male client", () => {
    expect(selectTemplate("male", [FEMALE])).toBeNull();
  });

  it("returns null when the list is empty for an unspecified client", () => {
    expect(selectTemplate("unspecified", [])).toBeNull();
  });
});

describe("templateWarning (BR-06 table, SPEC 08)", () => {
  const valid = DEFAULT_TEMPLATE_CONFIG;
  const tpl = (audience: Audience, config: unknown = valid) => ({
    audience,
    config,
  });

  it("has no warning when a template with texts applies", () => {
    expect(templateWarning("female", [tpl("female"), tpl("male")])).toBeNull();
    expect(templateWarning("male", [tpl("universal")])).toBeNull();
    expect(
      templateWarning("unspecified", [
        tpl("female"),
        tpl("male"),
        tpl("universal"),
      ]),
    ).toBeNull();
  });

  it("returns no-template when no template applies", () => {
    expect(templateWarning("unspecified", [tpl("female"), tpl("male")])).toBe(
      "no-template",
    );
    expect(templateWarning("female", [])).toBe("no-template");
  });

  it("returns no-texts when the chosen template has no valid texts", () => {
    expect(templateWarning("female", [tpl("female", null)])).toBe("no-texts");
  });

  it("does not use the Universal template in place of a template without texts", () => {
    expect(
      templateWarning("male", [tpl("male", null), tpl("universal", valid)]),
    ).toBe("no-texts");
  });
});
