/**
 * Tests for the template background rules (SPEC 06, step 2).
 * The files are built in code: a PNG or JPEG header with the chosen size.
 */
import { describe, expect, it } from "vitest";
import {
  MAX_BACKGROUND_BYTES,
  checkBackground,
  readImageInfo,
} from "./template-background";

/** Builds a PNG whose first chunk is IHDR with the given size, padded to `totalBytes`. */
function pngBytes(width: number, height: number, totalBytes = 33): Uint8Array {
  const bytes = new Uint8Array(totalBytes);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0, 0, 0, 13], 8); // IHDR data length
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // "IHDR"
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  bytes[24] = 8; // bit depth
  bytes[25] = 2; // color type
  return bytes;
}

/**
 * Builds a JPEG with a JFIF segment and a DHT segment before the frame header,
 * so the reader must skip segments to reach the size.
 */
function jpegBytes(width: number, height: number): Uint8Array {
  return new Uint8Array([
    0xff,
    0xd8, // SOI
    0xff,
    0xe0,
    0x00,
    0x10,
    ...new Array(14).fill(0), // APP0 (JFIF)
    0xff,
    0xc4,
    0x00,
    0x03,
    0x00, // DHT: a marker in the frame range that is not a frame
    0xff,
    0xc0,
    0x00,
    0x11,
    8, // SOF0, length, precision
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    3,
    ...new Array(9).fill(0), // three components
  ]);
}

describe("readImageInfo", () => {
  it("reads type and size from a PNG header", () => {
    expect(readImageInfo(pngBytes(1700, 1100))).toEqual({
      type: "image/png",
      width: 1700,
      height: 1100,
    });
  });

  it("reads type and size from a JPEG frame header after other segments", () => {
    expect(readImageInfo(jpegBytes(1700, 1100))).toEqual({
      type: "image/jpeg",
      width: 1700,
      height: 1100,
    });
  });

  it("returns null for a GIF, whatever it is named", () => {
    const gif = new TextEncoder().encode("GIF89a" + "\0".repeat(40));
    expect(readImageInfo(gif)).toBeNull();
  });

  it("returns null for text, even with a PNG name", () => {
    expect(readImageInfo(new TextEncoder().encode("hola"))).toBeNull();
  });

  it("returns null for an empty file", () => {
    expect(readImageInfo(new Uint8Array(0))).toBeNull();
  });

  it("returns null for a PNG whose first chunk is not IHDR", () => {
    const bytes = pngBytes(1700, 1100);
    bytes.set([0x74, 0x45, 0x58, 0x74], 12); // "tEXt"
    expect(readImageInfo(bytes)).toBeNull();
  });

  it("returns null for a truncated PNG header", () => {
    expect(readImageInfo(pngBytes(1700, 1100).slice(0, 20))).toBeNull();
  });

  it("returns null for a JPEG cut before its frame header", () => {
    expect(readImageInfo(jpegBytes(1700, 1100).slice(0, 30))).toBeNull();
  });
});

describe("checkBackground", () => {
  it("accepts a PNG of 1700 × 1100 pixels", () => {
    expect(checkBackground(pngBytes(1700, 1100))).toEqual({
      ok: true,
      type: "image/png",
    });
  });

  it("accepts a JPEG of 1700 × 1100 pixels", () => {
    expect(checkBackground(jpegBytes(1700, 1100))).toEqual({
      ok: true,
      type: "image/jpeg",
    });
  });

  it.each([
    [1080, 1350],
    [1700, 1200],
    [1600, 1100],
    [1100, 1700],
  ])("refuses a PNG of %i × %i with its size", (width, height) => {
    expect(checkBackground(pngBytes(width, height))).toEqual({
      ok: false,
      error: `El fondo debe medir 1700 × 1100 píxeles; esta imagen mide ${width} × ${height}.`,
    });
  });

  it("refuses a JPEG of the wrong size with its size", () => {
    expect(checkBackground(jpegBytes(1080, 1350))).toEqual({
      ok: false,
      error:
        "El fondo debe medir 1700 × 1100 píxeles; esta imagen mide 1080 × 1350.",
    });
  });

  it("refuses a text file renamed to .png with the type message", () => {
    expect(checkBackground(new TextEncoder().encode("no soy imagen"))).toEqual({
      ok: false,
      error: "El fondo debe ser una imagen PNG o JPG.",
    });
  });

  it("refuses a GIF with the type message", () => {
    const gif = new TextEncoder().encode("GIF89a" + "\0".repeat(40));
    expect(checkBackground(gif)).toEqual({
      ok: false,
      error: "El fondo debe ser una imagen PNG o JPG.",
    });
  });

  it("refuses an empty file with the type message", () => {
    expect(checkBackground(new Uint8Array(0))).toEqual({
      ok: false,
      error: "El fondo debe ser una imagen PNG o JPG.",
    });
  });

  it("refuses a truncated file with the type message", () => {
    expect(checkBackground(pngBytes(1700, 1100).slice(0, 20))).toEqual({
      ok: false,
      error: "El fondo debe ser una imagen PNG o JPG.",
    });
  });

  it("accepts a file of exactly 4 MB", () => {
    const bytes = pngBytes(1700, 1100, MAX_BACKGROUND_BYTES);
    expect(checkBackground(bytes)).toEqual({ ok: true, type: "image/png" });
  });

  it("refuses a valid file one byte over 4 MB with the size message", () => {
    const bytes = pngBytes(1700, 1100, MAX_BACKGROUND_BYTES + 1);
    expect(checkBackground(bytes)).toEqual({
      ok: false,
      error: "El fondo no puede pesar más de 4 MB.",
    });
  });

  it("checks the type before the size", () => {
    const bytes = new Uint8Array(MAX_BACKGROUND_BYTES + 1);
    expect(checkBackground(bytes)).toEqual({
      ok: false,
      error: "El fondo debe ser una imagen PNG o JPG.",
    });
  });
});
