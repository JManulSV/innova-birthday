/**
 * The inputs of the greeting preview: the text settings sent in the URL and
 * the sample name. Pure functions: the route reads the URL and passes the
 * parameters here.
 *
 * @see SPEC 07, "Route handlers" and "Preview samples"
 */
import { parseTemplateConfig, type TemplateConfig } from "./template-config";

/** The two sample names of the preview: a short one and a long one. */
export const PREVIEW_SAMPLE_NAMES = {
  short: "María López",
  long: "María Fernanda de los Ángeles González Rodríguez",
} as const;

/** Sample birth date of the preview. Its birthday text is among the longest. */
export const PREVIEW_BIRTH_DATE = "1990-09-30";

/** Which sample name the preview uses. */
export type PreviewSample = keyof typeof PREVIEW_SAMPLE_NAMES;

/** Result of reading the preview parameters. */
export type PreviewRequest =
  { ok: true; config: TemplateConfig; sample: PreviewSample } | { ok: false };

/**
 * Reads the `config` (JSON) and `sample` parameters of the preview URL. The
 * config must pass the same schema as a saved one.
 *
 * @param params - The parameters of the request URL.
 * @returns The settings and the sample, or `{ ok: false }` when a value is missing or invalid.
 * @example
 * parsePreviewRequest(new URLSearchParams("sample=short&config=nope")) // { ok: false }
 */
export function parsePreviewRequest(params: URLSearchParams): PreviewRequest {
  const sample = params.get("sample");
  if (sample !== "short" && sample !== "long") return { ok: false };

  const raw = params.get("config");
  if (raw === null) return { ok: false };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false };
  }

  const config = parseTemplateConfig(parsed);
  return config ? { ok: true, config, sample } : { ok: false };
}
