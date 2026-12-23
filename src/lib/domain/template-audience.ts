/**
 * The audiences of a greeting template and their Spanish labels.
 * Pure functions: no I/O. Labels are in Spanish because they are shown to users.
 *
 * @see SPEC 06, "Domain functions" and "Interface text"
 */
import { Constants } from "@/lib/db/database.types";

/** Every audience, in the order the forms show them. */
export const AUDIENCES = Constants.public.Enums.audience;

/** Audience of a greeting template: `female`, `male` or `universal`. */
export type Audience = (typeof AUDIENCES)[number];

const AUDIENCE_LABELS: Record<Audience, string> = {
  female: "Mujer",
  male: "Hombre",
  universal: "Universal",
};

/**
 * Returns the Spanish label of an audience, for lists, filters and forms.
 *
 * @param audience - The audience as stored.
 * @returns "Mujer", "Hombre" or "Universal".
 * @example
 * audienceLabel("female") // "Mujer"
 * @see SPEC 06, "Interface text"
 */
export function audienceLabel(audience: Audience): string {
  return AUDIENCE_LABELS[audience];
}
