/**
 * Tests for the results of the template actions that the form uses to choose
 * the next page (SPEC 07, step 7): a new background goes to Textos, a name-only
 * change goes back to the list. Auth and the database are replaced by fakes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { createTemplate, updateTemplate } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/db/internal-companies", () => ({
  getInternalCompany: vi.fn(),
}));
vi.mock("@/lib/db/template-backgrounds", () => ({
  uploadBackground: vi.fn(),
  removeBackgrounds: vi.fn(),
}));
vi.mock("@/lib/db/templates", () => ({
  activateTemplate: vi.fn(),
  deactivateTemplate: vi.fn(),
  findActiveTemplate: vi.fn(),
  getTemplate: vi.fn(),
  insertTemplate: vi.fn(),
  removeTemplate: vi.fn(),
  updateTemplate: vi.fn(),
}));

import { requireUser } from "@/lib/auth";
import { getInternalCompany } from "@/lib/db/internal-companies";
import { uploadBackground } from "@/lib/db/template-backgrounds";
import {
  findActiveTemplate,
  getTemplate,
  insertTemplate,
  updateTemplate as updateTemplateRow,
} from "@/lib/db/templates";

const ID = "7d1b4c0e-2f7a-4b8e-9c3d-1a2b3c4d5e6f";

/** A valid 1700 × 1100 JPG, as a file of the form. */
async function backgroundFile(): Promise<File> {
  const buffer = await sharp({
    create: {
      width: 1700,
      height: 1100,
      channels: 3,
      background: { r: 230, g: 240, b: 250 },
    },
  })
    .jpeg()
    .toBuffer();
  return new File([new Uint8Array(buffer)], "fondo.jpg", {
    type: "image/jpeg",
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireUser).mockResolvedValue({ id: "user" } as never);
  vi.mocked(getInternalCompany).mockResolvedValue({ active: true } as never);
  vi.mocked(findActiveTemplate).mockResolvedValue(null);
  vi.mocked(uploadBackground).mockResolvedValue(ID);
  vi.mocked(insertTemplate).mockResolvedValue({ ok: true, id: ID });
  vi.mocked(getTemplate).mockResolvedValue({
    id: ID,
    background_path: "old",
  } as never);
  vi.mocked(updateTemplateRow).mockResolvedValue(true);
});

describe("createTemplate", () => {
  it("returns the id of the new template and a new background", async () => {
    const form = new FormData();
    form.set("name", "Innova 2026");
    form.set("internalCompanyId", ID);
    form.set("audience", "female");
    form.set("background", await backgroundFile());

    const result = await createTemplate(form);

    expect(result).toEqual({ ok: true, id: ID, backgroundChanged: true });
  });
});

describe("updateTemplate", () => {
  it("keeps the background when only the name changes", async () => {
    const form = new FormData();
    form.set("name", "Nuevo nombre");

    const result = await updateTemplate(ID, form);

    expect(result).toEqual({ ok: true, id: ID, backgroundChanged: false });
    expect(uploadBackground).not.toHaveBeenCalled();
  });

  it("reports a changed background when a new file is stored", async () => {
    const form = new FormData();
    form.set("name", "Innova 2026");
    form.set("background", await backgroundFile());

    const result = await updateTemplate(ID, form);

    expect(result).toEqual({ ok: true, id: ID, backgroundChanged: true });
  });
});
