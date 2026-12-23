/**
 * Text settings of a greeting template: the font, size, color, case, center
 * and maximum width of the client's name and of the birthday text. Pure
 * functions and schemas: no I/O. Messages in the schemas are in Spanish
 * because the Textos page shows them.
 *
 * @see SPEC 07, "Text settings" and "Initial values of the form"
 */
import { z } from "zod";

/** Width of the 1700 × 1100 greeting image, in pixels. */
export const IMAGE_WIDTH = 1700;

/** Height of the 1700 × 1100 greeting image, in pixels. */
export const IMAGE_HEIGHT = 1100;

/** The fonts a template can use, in the order the form shows them. */
export const FONT_IDS = [
  "raleway-bold",
  "montserrat-medium",
  "montserrat-bold",
  "square-peg",
] as const;

/** Identifier of a font bundled with the app. */
export type FontId = (typeof FONT_IDS)[number];

/**
 * Settings of one text of the greeting (the name or the birthday).
 * Texts are always centered on (`centerX`, `centerY`).
 */
export const textSettingsSchema = z
  .object({
    font: z.enum(FONT_IDS, { error: "Elige una fuente." }),
    /** Size in pixels, from 16 to 200. */
    size: z
      .number({ error: "Escribe un número entero entre 16 y 200." })
      .int("Escribe un número entero entre 16 y 200.")
      .min(16, "Escribe un número entero entre 16 y 200.")
      .max(200, "Escribe un número entero entre 16 y 200."),
    /** Color as `#rrggbb`. */
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "Escribe un color como #004aad."),
    uppercase: z.boolean(),
    /** Horizontal center in pixels, from 0 to 1700. */
    centerX: z
      .number({ error: "Escribe un número entero entre 0 y 1700." })
      .int("Escribe un número entero entre 0 y 1700.")
      .min(0, "Escribe un número entero entre 0 y 1700.")
      .max(IMAGE_WIDTH, "Escribe un número entero entre 0 y 1700."),
    /** Vertical center in pixels, from 0 to 1100. */
    centerY: z
      .number({ error: "Escribe un número entero entre 0 y 1100." })
      .int("Escribe un número entero entre 0 y 1100.")
      .min(0, "Escribe un número entero entre 0 y 1100.")
      .max(IMAGE_HEIGHT, "Escribe un número entero entre 0 y 1100."),
    /** Maximum width of the text box in pixels, from 100 to 1700. */
    maxWidth: z
      .number({ error: "Escribe un número entero entre 100 y 1700." })
      .int("Escribe un número entero entre 100 y 1700.")
      .min(100, "Escribe un número entero entre 100 y 1700.")
      .max(IMAGE_WIDTH, "Escribe un número entero entre 100 y 1700."),
  })
  .refine(
    (settings) =>
      settings.centerX - settings.maxWidth / 2 >= 0 &&
      settings.centerX + settings.maxWidth / 2 <= IMAGE_WIDTH,
    {
      path: ["maxWidth"],
      error:
        "El texto se sale de la imagen: reduce el ancho máximo o mueve el centro.",
    },
  );

/** Settings of one text of the greeting. */
export type TextSettings = z.infer<typeof textSettingsSchema>;

/**
 * Text settings of a whole template: the client's name and the birthday.
 *
 * @see SPEC 07, "Text settings"
 */
export const templateConfigSchema = z.object({
  name: textSettingsSchema,
  birthday: textSettingsSchema,
});

/** Text settings of a whole template. */
export type TemplateConfig = z.infer<typeof templateConfigSchema>;

/**
 * Initial values of the Textos form, for a template without saved texts.
 *
 * @see SPEC 07, "Initial values of the form"
 */
export const DEFAULT_TEMPLATE_CONFIG: TemplateConfig = {
  name: {
    font: "montserrat-bold",
    size: 48,
    color: "#1f2937",
    uppercase: false,
    centerX: 850,
    centerY: 550,
    maxWidth: 800,
  },
  birthday: {
    font: "montserrat-medium",
    size: 40,
    color: "#1f2937",
    uppercase: false,
    centerX: 850,
    centerY: 640,
    maxWidth: 800,
  },
};

/**
 * Reads the settings stored in `templates.config`. A stored value that does
 * not pass the schema counts as not configured.
 *
 * @param raw - The value of the `config` column, as read from the database.
 * @returns The settings, or `null` when missing or invalid.
 * @example
 * parseTemplateConfig(null) // null
 * parseTemplateConfig([1, 2]) // null
 */
export function parseTemplateConfig(raw: unknown): TemplateConfig | null {
  const result = templateConfigSchema.safeParse(raw);
  return result.success ? result.data : null;
}
