/**
 * Tests for drawing a greeting image: the final JPG is 1700 × 1100, uses
 * 4:4:4 color, and CMYK backgrounds come out in normal colors (SPEC 07, step 4).
 */
import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { renderGreeting, type GreetingLayout } from "./greeting-image";

vi.mock("server-only", () => ({}));

/** A plain 1700 × 1100 background in the given color space. */
async function background(colorspace: "srgb" | "cmyk"): Promise<Uint8Array> {
  const buffer = await sharp({
    create: {
      width: 1700,
      height: 1100,
      channels: 3,
      background: { r: 230, g: 240, b: 250 },
    },
  })
    .toColourspace(colorspace)
    .jpeg({ quality: 90 })
    .toBuffer();
  return new Uint8Array(buffer);
}

/** A layout with one short name and one birthday line, as the Innova design. */
const LAYOUT: GreetingLayout = {
  name: {
    lines: ["MARÍA LÓPEZ"],
    size: 44,
    font: "raleway-bold",
    color: "#004aad",
    centerX: 1283,
    centerY: 512,
    maxWidth: 700,
  },
  birthday: {
    lines: ["30 de septiembre de 2026"],
    size: 44,
    font: "raleway-bold",
    color: "#004aad",
    centerX: 1272,
    centerY: 926,
    maxWidth: 500,
  },
};

describe("renderGreeting", () => {
  it("makes a 1700 × 1100 JPG with 4:4:4 color", async () => {
    const jpg = await renderGreeting(await background("srgb"), LAYOUT);
    const metadata = await sharp(jpg).metadata();

    expect(metadata.format).toBe("jpeg");
    expect(metadata.width).toBe(1700);
    expect(metadata.height).toBe(1100);
    expect(metadata.chromaSubsampling).toBe("4:4:4");
  });

  it("draws the text in the image, so it differs from the bare background", async () => {
    const bare = await background("srgb");
    const jpg = await renderGreeting(bare, LAYOUT);
    const bareRaw = await sharp(Buffer.from(bare)).raw().toBuffer();
    const drawnRaw = await sharp(jpg).raw().toBuffer();

    expect(Buffer.compare(bareRaw, drawnRaw)).not.toBe(0);
  });

  it("converts a CMYK background to normal colors", async () => {
    const cmyk = await background("cmyk");
    const jpg = await renderGreeting(cmyk, LAYOUT);
    const metadata = await sharp(jpg).metadata();

    expect(metadata.channels).toBe(3);
    expect(metadata.width).toBe(1700);
    expect(metadata.height).toBe(1100);
  });
});
