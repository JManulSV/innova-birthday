/**
 * The Textos form keeps what the user typed as text, so a half-typed number
 * survives. These functions turn that draft into settings for the schema and
 * back. A blank number becomes `NaN`, which the schema rejects with the usual
 * field message. Pure functions.
 *
 * @see SPEC 07, "Textos page" and "Field errors"
 */
import type { FontId, TemplateConfig, TextSettings } from "./template-config";

/** One text of the form, with numbers still as typed. */
export type TextDraft = {
  font: FontId;
  size: string;
  color: string;
  uppercase: boolean;
  centerX: string;
  centerY: string;
  maxWidth: string;
};

/** Both texts of the form. */
export type TextsDraft = { name: TextDraft; birthday: TextDraft };

/** Which text a field belongs to: the key of `TextsDraft`. */
export type TextGroup = keyof TextsDraft;

/**
 * Turns the settings of a template into the values of the form.
 *
 * @param config - The saved or default settings.
 * @returns The draft, with numbers as text.
 */
export function draftFromConfig(config: TemplateConfig): TextsDraft {
  return {
    name: textDraftFrom(config.name),
    birthday: textDraftFrom(config.birthday),
  };
}

/**
 * Turns one text's settings into its draft.
 *
 * @param settings - The settings of one text.
 * @returns The draft of that text.
 */
function textDraftFrom(settings: TextSettings): TextDraft {
  return {
    font: settings.font,
    size: String(settings.size),
    color: settings.color,
    uppercase: settings.uppercase,
    centerX: String(settings.centerX),
    centerY: String(settings.centerY),
    maxWidth: String(settings.maxWidth),
  };
}

/**
 * Reads a number typed in the form. A blank field is `NaN`, not `0`.
 *
 * @param value - The text of the input.
 * @returns The number, or `NaN` when the input is blank.
 */
function numberOf(value: string): number {
  return value.trim() === "" ? Number.NaN : Number(value);
}

/**
 * Turns the form values into settings for `templateConfigSchema`. Not
 * validated here: the schema decides what is an error.
 *
 * @param draft - The values of the form.
 * @returns The settings, with `NaN` for blank numbers.
 */
export function configFromDraft(draft: TextsDraft): TemplateConfig {
  return {
    name: textSettingsFrom(draft.name),
    birthday: textSettingsFrom(draft.birthday),
  };
}

/**
 * Turns one text's draft into its settings.
 *
 * @param draft - The draft of one text.
 * @returns The settings of that text.
 */
function textSettingsFrom(draft: TextDraft): TextSettings {
  return {
    font: draft.font,
    size: numberOf(draft.size),
    color: draft.color,
    uppercase: draft.uppercase,
    centerX: numberOf(draft.centerX),
    centerY: numberOf(draft.centerY),
    maxWidth: numberOf(draft.maxWidth),
  };
}

/**
 * Names the field an error belongs to, from the path of a schema issue, such
 * as `name.size`. Only the first error of each field is kept by callers.
 *
 * @param path - The path of the issue, such as `["name", "size"]`.
 * @returns The field key, joined with dots.
 */
export function fieldKey(path: readonly PropertyKey[]): string {
  return path.map(String).join(".");
}
