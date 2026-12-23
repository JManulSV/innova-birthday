/**
 * The fields of one text of the greeting (the name or the birthday). Controlled
 * by the form: it shows the values and reports every change.
 *
 * @see SPEC 07, "Textos page" and "Interface text"
 */
"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FONT_IDS, type FontId } from "@/lib/domain/template-config";
import type { TextDraft, TextGroup } from "@/lib/domain/texts-draft";

/** Same look as the text fields, for a native select. */
const SELECT_CLASS =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Spanish names of the fonts, as the form shows them. */
const FONT_LABELS: Record<FontId, string> = {
  "raleway-bold": "Raleway negrita",
  "montserrat-medium": "Montserrat media",
  "montserrat-bold": "Montserrat negrita",
  "square-peg": "Square Peg (manuscrita)",
};

/** Spanish names of the two groups. */
const GROUP_LABELS: Record<TextGroup, string> = {
  name: "Nombre",
  birthday: "Cumpleaños",
};

/** Props of {@link TextFields}. */
type Props = {
  group: TextGroup;
  draft: TextDraft;
  /** Error per field, keyed `group.field`. */
  errors: Record<string, string>;
  onChange: (patch: Partial<TextDraft>) => void;
};

/**
 * Shows the fields of one text, with its error under each field.
 *
 * @param props - The group, its values, the errors and the change handler.
 */
export function TextFields({ group, draft, errors, onChange }: Props) {
  /** Error of one field, if the form has one. */
  const errorOf = (field: keyof TextDraft) => errors[`${group}.${field}`];

  /** Input of a whole number, with its error. */
  const numberField = (
    field: "size" | "centerX" | "centerY" | "maxWidth",
    label: string,
  ) => {
    const error = errorOf(field);
    return (
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${group}-${field}`}>{label}</Label>
        <Input
          id={`${group}-${field}`}
          type="number"
          inputMode="numeric"
          value={draft[field]}
          aria-invalid={error ? true : undefined}
          onChange={(event) => onChange({ [field]: event.target.value })}
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    );
  };

  const colorError = errorOf("color");
  const fontError = errorOf("font");

  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border p-4">
      <legend className="px-1 text-sm font-medium">
        {GROUP_LABELS[group]}
      </legend>

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${group}-font`}>Fuente</Label>
        <select
          id={`${group}-font`}
          className={SELECT_CLASS}
          value={draft.font}
          aria-invalid={fontError ? true : undefined}
          onChange={(event) => onChange({ font: event.target.value as FontId })}
        >
          {FONT_IDS.map((font) => (
            <option key={font} value={font}>
              {FONT_LABELS[font]}
            </option>
          ))}
        </select>
        {fontError && <p className="text-sm text-destructive">{fontError}</p>}
      </div>

      {numberField("size", "Tamaño (px)")}

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${group}-color`}>Color</Label>
        <Input
          id={`${group}-color`}
          value={draft.color}
          aria-invalid={colorError ? true : undefined}
          onChange={(event) => onChange({ color: event.target.value })}
        />
        {colorError && <p className="text-sm text-destructive">{colorError}</p>}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.uppercase}
          onChange={(event) => onChange({ uppercase: event.target.checked })}
        />
        Mayúsculas
      </label>

      {numberField("centerX", "Centro horizontal (px)")}
      {numberField("centerY", "Centro vertical (px)")}
      {numberField("maxWidth", "Ancho máximo (px)")}
    </fieldset>
  );
}
