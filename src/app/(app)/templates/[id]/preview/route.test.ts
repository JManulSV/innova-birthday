/**
 * Tests for the greeting preview route: the status of each answer and that the
 * image is a JPG of the greeting size (SPEC 07, step 5). Auth and database are
 * replaced by fakes; the fonts and the image code are the real ones.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { DEFAULT_TEMPLATE_CONFIG } from "@/lib/domain/template-config";
import { GET } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("@/lib/db/templates", () => ({ getTemplate: vi.fn() }));
vi.mock("@/lib/db/template-backgrounds", () => ({
  downloadBackground: vi.fn(),
}));

import { getUser } from "@/lib/auth";
import { getTemplate } from "@/lib/db/templates";
import { downloadBackground } from "@/lib/db/template-backgrounds";

const ID = "7d1b4c0e-2f7a-4b8e-9c3d-1a2b3c4d5e6f";
const CONFIG = JSON.stringify(DEFAULT_TEMPLATE_CONFIG);

/** Calls the route with a query string and the template id. */
function call(query: Record<string, string>, id = ID): Promise<Response> {
  const url = new URL(`http://localhost/templates/${id}/preview`);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return GET(new Request(url), {
    params: Promise.resolve({ id }),
  } as RouteContext<"/templates/[id]/preview">);
}

/** A plain 1700 × 1100 JPG to stand in for a background. */
async function backgroundFile(): Promise<Blob> {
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
  vi.mocked(getUser).mockResolvedValue({ id: "user" } as never);
  vi.mocked(getTemplate).mockResolvedValue({
    id: ID,
    background_path: "7d1b4c0e-2f7a-4b8e-9c3d-000000000000",
  } as never);
  vi.mocked(downloadBackground).mockImplementation(async () =>
    backgroundFile(),
  );
});

describe("GET /templates/[id]/preview", () => {
  it("answers 401 without a session", async () => {
    vi.mocked(getUser).mockResolvedValueOnce(null);
    const response = await call({ config: CONFIG, sample: "short" });
    expect(response.status).toBe(401);
  });

  it("answers 404 for an id that is not a UUID", async () => {
    const response = await call({ config: CONFIG, sample: "short" }, "nope");
    expect(response.status).toBe(404);
  });

  it("answers 404 for an unknown template", async () => {
    vi.mocked(getTemplate).mockResolvedValueOnce(null);
    const response = await call({ config: CONFIG, sample: "short" });
    expect(response.status).toBe(404);
  });

  it("answers 400 for invalid values", async () => {
    const response = await call({ config: "{}", sample: "short" });
    expect(response.status).toBe(400);
  });

  it("answers 422 with the message of the error when the name does not fit", async () => {
    const response = await call({
      config: JSON.stringify({
        ...DEFAULT_TEMPLATE_CONFIG,
        name: { ...DEFAULT_TEMPLATE_CONFIG.name, maxWidth: 100 },
      }),
      sample: "long",
    });
    expect(response.status).toBe(422);
    expect(await response.text()).toBe(
      "El nombre no cabe en la plantilla. Aumenta el ancho máximo o reduce el tamaño.",
    );
  });

  it("answers a 1700 × 1100 JPG with no cache for the short and the long sample", async () => {
    for (const sample of ["short", "long"]) {
      const response = await call({ config: CONFIG, sample });
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("image/jpeg");
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");

      const metadata = await sharp(
        Buffer.from(await response.arrayBuffer()),
      ).metadata();
      expect(metadata.width).toBe(1700);
      expect(metadata.height).toBe(1100);
    }
  });
});
