/**
 * Tests for saving the Textos form (SPEC 07, step 6): the session, the id, the
 * field errors keyed `group.field`, and the database call. Auth and the
 * database are replaced by fakes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TEMPLATE_CONFIG } from "@/lib/domain/template-config";
import { saveTemplateTexts } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/db/templates", () => ({ saveTemplateConfig: vi.fn() }));

import { requireUser } from "@/lib/auth";
import { saveTemplateConfig } from "@/lib/db/templates";

const ID = "7d1b4c0e-2f7a-4b8e-9c3d-1a2b3c4d5e6f";

beforeEach(() => {
  vi.mocked(requireUser).mockResolvedValue({ id: "user" } as never);
  vi.mocked(saveTemplateConfig).mockResolvedValue(true);
});

describe("saveTemplateTexts", () => {
  it("saves valid settings and answers ok", async () => {
    const result = await saveTemplateTexts(ID, DEFAULT_TEMPLATE_CONFIG);

    expect(result).toEqual({ ok: true });
    expect(saveTemplateConfig).toHaveBeenCalledWith(
      ID,
      DEFAULT_TEMPLATE_CONFIG,
    );
  });

  it("answers the not-found message for an id that is not a UUID", async () => {
    const result = await saveTemplateTexts("nope", DEFAULT_TEMPLATE_CONFIG);

    expect(result).toEqual({
      ok: false,
      error: "No se encontró la plantilla.",
    });
    expect(saveTemplateConfig).not.toHaveBeenCalled();
  });

  it("answers the not-found message when no template has the id", async () => {
    vi.mocked(saveTemplateConfig).mockResolvedValueOnce(false);

    const result = await saveTemplateTexts(ID, DEFAULT_TEMPLATE_CONFIG);
    expect(result).toEqual({
      ok: false,
      error: "No se encontró la plantilla.",
    });
  });

  it("returns the first error of each field, keyed group.field", async () => {
    const result = await saveTemplateTexts(ID, {
      ...DEFAULT_TEMPLATE_CONFIG,
      birthday: { ...DEFAULT_TEMPLATE_CONFIG.birthday, size: 500 },
    });

    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        "birthday.size": "Escribe un número entero entre 16 y 200.",
      },
    });
    expect(saveTemplateConfig).not.toHaveBeenCalled();
  });
});

/** Values that the form never sends, as a forged request could. */
const FORGED: { label: string; input: unknown; field: string }[] = [
  {
    label: "a font that is not in the list",
    input: withName({ font: "comic-sans" }),
    field: "name.font",
  },
  {
    label: "a size above the limit",
    input: withName({ size: 9999 }),
    field: "name.size",
  },
  {
    label: "a color that is not hex",
    input: withName({ color: "javascript:alert(1)" }),
    field: "name.color",
  },
  {
    label: "a box that leaves the image on the left",
    input: withName({ centerX: 0, maxWidth: 800 }),
    field: "name.maxWidth",
  },
  {
    label: "a text as a string instead of a number",
    input: withName({ size: "48" }),
    field: "name.size",
  },
  {
    label: "a config that is not an object",
    input: "[1, 2]",
    field: "",
  },
];

/** The default settings with one field of the name changed. */
function withName(changes: Record<string, unknown>) {
  return {
    ...DEFAULT_TEMPLATE_CONFIG,
    name: { ...DEFAULT_TEMPLATE_CONFIG.name, ...changes },
  };
}

describe("saveTemplateTexts with forged values", () => {
  it.each(FORGED)(
    "refuses $label and saves nothing",
    async ({ input, field }) => {
      const result = await saveTemplateTexts(ID, input);

      expect(result.ok).toBe(false);
      expect(saveTemplateConfig).not.toHaveBeenCalled();
      if (!result.ok && field) {
        expect(result.fieldErrors).toHaveProperty([field]);
      }
    },
  );

  it("refuses a forged request even when the user has no session", async () => {
    vi.mocked(requireUser).mockRejectedValueOnce(new Error("no session"));

    await expect(
      saveTemplateTexts(ID, DEFAULT_TEMPLATE_CONFIG),
    ).rejects.toThrow("no session");
    expect(saveTemplateConfig).not.toHaveBeenCalled();
  });
});
