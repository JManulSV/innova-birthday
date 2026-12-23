/**
 * Rules for the background image of a greeting template: exact size, maximum
 * weight and allowed type. The size is read from the file's own bytes, so the
 * check never trusts the file name or the declared content type.
 * Pure functions: no I/O. Messages are in Spanish because they are shown to users.
 *
 * @see SPEC 06, "Domain functions" and "Interface text"
 */

/** Required width of a background, in pixels. */
export const BACKGROUND_WIDTH = 1700;

/** Required height of a background, in pixels. */
export const BACKGROUND_HEIGHT = 1100;

/** Largest accepted background, in bytes (4 MB). */
export const MAX_BACKGROUND_BYTES = 4 * 1024 * 1024;

/** Content types a background can have. */
export type BackgroundType = "image/png" | "image/jpeg";

/** Type and pixel size read from an image's header. */
export type BackgroundInfo = {
  type: BackgroundType;
  width: number;
  height: number;
};

/** The eight bytes that start every PNG file. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * Reads a 32-bit big-endian unsigned integer. The caller checks the length first.
 *
 * @param bytes - The file bytes.
 * @param offset - Position of the first byte.
 * @returns The value.
 */
function readUint32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

/**
 * Reads a 16-bit big-endian unsigned integer. The caller checks the length first.
 *
 * @param bytes - The file bytes.
 * @param offset - Position of the first byte.
 * @returns The value.
 */
function readUint16(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

/**
 * Reads the size of a PNG from its first chunk, which must be `IHDR`.
 *
 * @param bytes - The file bytes.
 * @returns The PNG info, or `null` when the bytes are not a PNG header.
 */
function readPng(bytes: Uint8Array): BackgroundInfo | null {
  if (bytes.length < 24) return null;
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return null;
  const chunkType = String.fromCharCode(
    bytes[12],
    bytes[13],
    bytes[14],
    bytes[15],
  );
  if (chunkType !== "IHDR") return null;
  return {
    type: "image/png",
    width: readUint32(bytes, 16),
    height: readUint32(bytes, 20),
  };
}

/**
 * Whether a JPEG marker starts a frame header (SOF), which holds the size.
 * DHT (C4), JPG (C8) and DAC (CC) use the same range but are not frames.
 *
 * @param marker - The byte after 0xFF.
 * @returns `true` for a start-of-frame marker.
 */
function isStartOfFrame(marker: number): boolean {
  return (
    marker >= 0xc0 &&
    marker <= 0xcf &&
    marker !== 0xc4 &&
    marker !== 0xc8 &&
    marker !== 0xcc
  );
}

/**
 * Reads the size of a JPEG by walking its segments until the frame header.
 *
 * @param bytes - The file bytes.
 * @returns The JPEG info, or `null` when the file is not a JPEG or ends first.
 */
function readJpeg(bytes: Uint8Array): BackgroundInfo | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;

  let position = 2;
  while (position + 4 <= bytes.length) {
    if (bytes[position] !== 0xff) return null;
    const marker = bytes[position + 1];

    // Fill byte: 0xFF used as padding before a marker.
    if (marker === 0xff) {
      position += 1;
      continue;
    }
    // Markers without a length: SOI, TEM and RST0 to RST7.
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      position += 2;
      continue;
    }
    // End of image or start of scan before any frame header: no size.
    if (marker === 0xd9 || marker === 0xda) return null;

    if (isStartOfFrame(marker)) {
      if (position + 9 > bytes.length) return null;
      return {
        type: "image/jpeg",
        height: readUint16(bytes, position + 5),
        width: readUint16(bytes, position + 7),
      };
    }

    position += 2 + readUint16(bytes, position + 2);
  }
  return null;
}

/**
 * Reads the type and pixel size of a PNG or JPEG from its header.
 * Any other content returns `null`, whatever the file name or declared type says.
 *
 * @param bytes - The complete file bytes.
 * @returns The type and size, or `null` when the bytes are not a PNG or JPEG header.
 * @example
 * readImageInfo(pngBytes1700x1100) // { type: "image/png", width: 1700, height: 1100 }
 * readImageInfo(new TextEncoder().encode("hola")) // null
 * @see SPEC 06, "Domain functions"
 */
export function readImageInfo(bytes: Uint8Array): BackgroundInfo | null {
  return readPng(bytes) ?? readJpeg(bytes);
}

/**
 * Checks a background before it is stored. The checks run in this order:
 * type, then size in bytes, then pixel size.
 *
 * @param bytes - The complete file bytes, as uploaded.
 * @returns `{ ok: true, type }` when valid, or `{ ok: false, error }` with the Spanish message to show.
 * @example
 * checkBackground(pngBytes1080x1350) // { ok: false, error: "El fondo debe medir 1700 × 1100 píxeles; esta imagen mide 1080 × 1350." }
 * @see SPEC 06, "Interface text"
 */
export function checkBackground(
  bytes: Uint8Array,
): { ok: true; type: BackgroundType } | { ok: false; error: string } {
  const info = readImageInfo(bytes);
  if (!info) {
    return { ok: false, error: "El fondo debe ser una imagen PNG o JPG." };
  }
  if (bytes.length > MAX_BACKGROUND_BYTES) {
    return { ok: false, error: "El fondo no puede pesar más de 4 MB." };
  }
  if (info.width !== BACKGROUND_WIDTH || info.height !== BACKGROUND_HEIGHT) {
    return {
      ok: false,
      error: `El fondo debe medir ${BACKGROUND_WIDTH} × ${BACKGROUND_HEIGHT} píxeles; esta imagen mide ${info.width} × ${info.height}.`,
    };
  }
  return { ok: true, type: info.type };
}
