/**
 * Tests for the greeting of a client (SPEC 07, step 8): the order of the checks
 * in `prepareGreeting`, the choice of template (BR-06), and the image of
 * `generateGreeting`. The database is replaced by fakes; fonts and images are real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import type { ClientRow } from "@/lib/db/clients";
import type { Tables } from "@/lib/db/database.types";
import { DEFAULT_TEMPLATE_CONFIG } from "@/lib/domain/template-config";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/templates", () => ({ listActiveTemplates: vi.fn() }));
vi.mock("@/lib/db/template-backgrounds", () => ({
  backgroundExists: vi.fn(),
  downloadBackground: vi.fn(),
}));

import {
  backgroundExists,
  downloadBackground,
} from "@/lib/db/template-backgrounds";
import { listActiveTemplates } from "@/lib/db/templates";
import { generateGreeting, prepareGreeting } from "./greetings";

const COMPANY = "11111111-1111-4111-8111-111111111111";

/** A client with the columns the greeting needs. */
function client(overrides: Partial<ClientRow> = {}): ClientRow {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    active: true,
    birth_date: "1990-09-30",
    client_company_id: null,
    created_at: "",
    email: null,
    full_name: "María López",
    gender: "female",
    internal_company_id: COMPANY,
    notes: null,
    phone: null,
    updated_at: "",
    internal_company: { name: "Innova" },
    client_company: null,
    ...overrides,
  } as ClientRow;
}

/** An active template row with the given audience and config. */
function template(
  audience: "female" | "male" | "universal",
  config: unknown = DEFAULT_TEMPLATE_CONFIG,
): Tables<"templates"> {
  return {
    id: `template-${audience}`,
    name: `Plantilla ${audience}`,
    audience,
    background_path: "33333333-3333-4333-8333-333333333333",
    config,
    active: true,
    internal_company_id: COMPANY,
    created_at: "",
  } as unknown as Tables<"templates">;
}

/** A valid 1700 × 1100 background. */
async function background(): Promise<Blob> {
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
  return new Blob([new Uint8Array(buffer)], { type: "image/jpeg" });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listActiveTemplates).mockResolvedValue([]);
  vi.mocked(backgroundExists).mockResolvedValue(true);
  vi.mocked(downloadBackground).mockImplementation(async () => background());
});

/** A year that is not the current one, so the tests show the year is passed in. */
const YEAR = 2027;

describe("prepareGreeting", () => {
  it("prints the year it receives in the birthday text (BR-15)", async () => {
    vi.mocked(listActiveTemplates).mockResolvedValue([template("female")]);

    const result = await prepareGreeting(
      client({ birth_date: "1990-01-02" }),
      YEAR,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.layout.birthday.lines.join(" ")).toContain("2027");
  });

  it("refuses an inactive client before looking at templates", async () => {
    const result = await prepareGreeting(client({ active: false }), YEAR);

    expect(result).toEqual({ ok: false, error: "client-inactive" });
    expect(listActiveTemplates).not.toHaveBeenCalled();
  });

  it("reports no-template when the company has no template for the client", async () => {
    vi.mocked(listActiveTemplates).mockResolvedValue([template("male")]);

    expect(await prepareGreeting(client(), YEAR)).toEqual({
      ok: false,
      error: "no-template",
    });
  });

  it("does not fall back to the universal template when the template has no texts", async () => {
    vi.mocked(listActiveTemplates).mockResolvedValue([
      template("female", null),
      template("universal"),
    ]);

    expect(await prepareGreeting(client(), YEAR)).toEqual({
      ok: false,
      error: "no-texts",
      templateId: "template-female",
    });
  });

  it("reports background-missing, with the template id, when the background file is gone", async () => {
    vi.mocked(listActiveTemplates).mockResolvedValue([template("female")]);
    vi.mocked(backgroundExists).mockResolvedValueOnce(false);

    expect(await prepareGreeting(client(), YEAR)).toEqual({
      ok: false,
      error: "background-missing",
      templateId: "template-female",
    });
  });

  it("uses the template of the client's audience when it is configured", async () => {
    vi.mocked(listActiveTemplates).mockResolvedValue([
      template("universal"),
      template("female"),
    ]);

    const result = await prepareGreeting(client(), YEAR);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.template.id).toBe("template-female");
    expect(result.layout.name.lines).toEqual(["María López"]);
  });
});

describe("generateGreeting", () => {
  it("returns a 1700 × 1100 JPG for a configured template", async () => {
    vi.mocked(listActiveTemplates).mockResolvedValue([template("female")]);

    const result = await generateGreeting(client(), YEAR);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const metadata = await sharp(result.image).metadata();
    expect(metadata.format).toBe("jpeg");
    expect(metadata.width).toBe(1700);
    expect(metadata.height).toBe(1100);
  });

  it("reports background-missing when the background file is gone", async () => {
    vi.mocked(listActiveTemplates).mockResolvedValue([template("female")]);
    vi.mocked(downloadBackground).mockResolvedValueOnce(null);

    expect(await generateGreeting(client(), YEAR)).toEqual({
      ok: false,
      error: "background-missing",
    });
  });
});
