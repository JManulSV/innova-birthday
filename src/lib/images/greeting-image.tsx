/**
 * Draws a greeting: the texts with `next/og` on a transparent 1700 × 1100
 * image, then `sharp` puts them over the template background and encodes the
 * final JPG. Server only.
 *
 * `renderGreeting` accepts only a finished layout, so every check (characters,
 * fit) has already happened before anything is drawn.
 *
 * @see SPEC 07, "Fonts and rendering"
 */
import "server-only";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getFontData } from "./fonts";
import {
  IMAGE_HEIGHT,
  IMAGE_WIDTH,
  type FontId,
} from "@/lib/domain/template-config";

/** Line height of a text, as a share of its size (SPEC 07). */
const LINE_HEIGHT = 1.1;

/** A text ready to draw: its lines, size and place. */
export type PlacedText = {
  lines: string[];
  size: number;
  font: FontId;
  color: string;
  centerX: number;
  centerY: number;
  maxWidth: number;
};

/** Both texts of a greeting, ready to draw. */
export type GreetingLayout = { name: PlacedText; birthday: PlacedText };

/**
 * Draws the texts on a transparent image of the greeting size.
 *
 * @param layout - The texts, already fitted.
 * @returns A PNG with the texts only, as bytes.
 */
async function renderTextOverlay(layout: GreetingLayout): Promise<Buffer> {
  const texts = [layout.name, layout.birthday];
  const fontIds = [...new Set(texts.map((text) => text.font))];

  // next/og needs each font as data. Each family is registered once, so the
  // weight is always 400 and the font is chosen by its family name.
  const fonts = await Promise.all(
    fontIds.map(async (id) => {
      const data = await getFontData(id);
      return {
        name: id,
        data: data.buffer.slice(
          data.byteOffset,
          data.byteOffset + data.byteLength,
        ) as ArrayBuffer,
        weight: 400 as const,
        style: "normal" as const,
      };
    }),
  );

  const element = (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: IMAGE_WIDTH,
        height: IMAGE_HEIGHT,
      }}
    >
      {texts.map((text, index) => {
        // Two lines are centered on the same centerY with a line height of 1.1.
        const height = text.lines.length * text.size * LINE_HEIGHT;
        return (
          <div
            key={index}
            style={{
              position: "absolute",
              left: text.centerX - text.maxWidth / 2,
              top: text.centerY - height / 2,
              width: text.maxWidth,
              height,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: text.font,
              fontSize: text.size,
              lineHeight: LINE_HEIGHT,
              color: text.color,
              textAlign: "center",
              whiteSpace: "pre",
            }}
          >
            {text.lines.map((line, lineIndex) => (
              <div
                key={lineIndex}
                style={{ display: "flex", justifyContent: "center" }}
              >
                {line}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );

  const response = new ImageResponse(element, {
    width: IMAGE_WIDTH,
    height: IMAGE_HEIGHT,
    fonts,
  });
  return Buffer.from(await response.arrayBuffer());
}

/**
 * Makes the final greeting image: the background in sRGB with the texts on top,
 * encoded as a JPG at quality 90 with 4:4:4 color. Backgrounds in CMYK are
 * converted to normal colors.
 *
 * @param background - The bytes of the template background (PNG or JPG).
 * @param layout - The texts, already fitted by `layoutGreeting`.
 * @returns The greeting as JPG bytes, 1700 × 1100 pixels.
 * @see SPEC 07, "Fonts and rendering"
 */
export async function renderGreeting(
  background: Uint8Array,
  layout: GreetingLayout,
): Promise<Buffer> {
  const overlay = await renderTextOverlay(layout);

  return sharp(Buffer.from(background))
    .resize(IMAGE_WIDTH, IMAGE_HEIGHT, { fit: "fill" })
    .toColorspace("srgb")
    .composite([{ input: overlay, left: 0, top: 0 }])
    .jpeg({ quality: 90, chromaSubsampling: "4:4:4" })
    .toBuffer();
}
