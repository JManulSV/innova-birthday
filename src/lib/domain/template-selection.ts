/**
 * Chooses the greeting template of a client (BR-06). Pure function: the
 * caller passes the active templates of the client's internal company.
 *
 * @see BR-06
 * @see SPEC 07, "Domain functions"
 */
import { Constants } from "@/lib/db/database.types";
import type { Audience } from "./template-audience";
import { parseTemplateConfig } from "./template-config";

/** Every gender a client can have, as stored. */
export const GENDERS = Constants.public.Enums.gender;

/** Gender of a client: `female`, `male` or `unspecified`. */
export type Gender = (typeof GENDERS)[number];

/**
 * Picks the template of a client. A female or male client gets the active
 * template of their audience, or the active Universal template when there is
 * none. An unspecified client gets the active Universal template.
 *
 * @param gender - The gender of the client.
 * @param activeTemplates - The active templates of the client's internal company.
 * @returns The template to use, or `null` when there is no template ("no template").
 * @example
 * selectTemplate("male", [{ audience: "universal" }]) // the Universal template
 * selectTemplate("unspecified", [{ audience: "female" }, { audience: "male" }]) // null
 * @see BR-06
 */
export function selectTemplate<T extends { audience: Audience }>(
  gender: Gender,
  activeTemplates: T[],
): T | null {
  const matchingAudience: Audience | null =
    gender === "female" ? "female" : gender === "male" ? "male" : null;

  const matching = activeTemplates.find((t) => t.audience === matchingAudience);
  if (matching) return matching;

  return activeTemplates.find((t) => t.audience === "universal") ?? null;
}

/**
 * Says whether a client's greeting can be made, for the badges of the
 * Cumpleaños screen. It uses the same rules as the greeting itself (BR-06):
 * the template is chosen with `selectTemplate`, and its texts must be valid.
 *
 * @param gender - The gender of the client.
 * @param activeTemplates - The active templates of the client's internal company.
 * @returns "no-template" when no template applies, "no-texts" when the chosen
 *   template has no valid texts, or `null` when the greeting can be made.
 * @example
 * templateWarning("female", []) // "no-template"
 * @see BR-06
 * @see SPEC 08, "Domain functions"
 */
export function templateWarning(
  gender: Gender,
  activeTemplates: { audience: Audience; config: unknown }[],
): "no-template" | "no-texts" | null {
  const template = selectTemplate(gender, activeTemplates);
  if (!template) return "no-template";
  return parseTemplateConfig(template.config) ? null : "no-texts";
}
