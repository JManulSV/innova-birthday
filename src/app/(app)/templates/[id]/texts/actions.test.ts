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
