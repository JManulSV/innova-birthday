/**
 * Preview of a template's greeting: the same code that makes the real greeting
 * (`layoutGreeting` and `renderGreeting`), with the text settings from the URL,
 * saved or not, and a sample name. The image is never stored. Server only.
 *
 * @see SPEC 07, "Route handlers" and "Preview samples"
 */
import { z } from "zod";

import { getUser } from "@/lib/auth";
import { getTemplate } from "@/lib/db/templates";
import { downloadBackground } from "@/lib/db/template-backgrounds";
import { greetingErrorMessage } from "@/lib/domain/greeting-error";
import { greetingYear } from "@/lib/domain/mexico-date";
import {
  PREVIEW_BIRTH_DATE,
  PREVIEW_SAMPLE_NAMES,
  parsePreviewRequest,
} from "@/lib/domain/preview-request";
import { layoutGreeting, renderGreeting } from "@/lib/images/greeting-image";

/** The preview is never kept by the browser or a cache. */
const CACHE_CONTROL = "private, no-store";

/**
 * Builds a plain-text answer in Spanish with the given status.
 *
 * @param status - The HTTP status.
 * @param message - The text to show.
 * @returns The response.
 */
function text(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL },
  });
}

/**
 * Returns the preview JPG of a template with the text settings of the URL.
 *
 * @param request - The request; its `config` (JSON) and `sample` parameters are read.
 * @param context.params - The template id, as a promise (Next.js 16).
 * @returns The JPG; 401 without a session; 404 for an unknown template; 400 for
 *   invalid values; 422 with the message of a `GreetingError`.
 * @see SPEC 07, "Route handlers"
 */
export async function GET(
  request: Request,
  context: RouteContext<"/templates/[id]/preview">,
): Promise<Response> {
  const user = await getUser();
  if (!user) return text(401, "No autorizado.");

  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return text(404, "No se encontró la plantilla.");
  }

  const template = await getTemplate(id);
  if (!template) return text(404, "No se encontró la plantilla.");

  const preview = parsePreviewRequest(new URL(request.url).searchParams);
  if (!preview.ok) {
    return text(400, "Los valores de la vista previa no son válidos.");
  }

  const background = await downloadBackground(template.background_path);
  if (!background) {
    return text(422, greetingErrorMessage("background-missing"));
  }

  const layout = await layoutGreeting(preview.config, {
    fullName: PREVIEW_SAMPLE_NAMES[preview.sample],
    birthDate: PREVIEW_BIRTH_DATE,
    year: greetingYear(),
  });
  if (!layout.ok) {
    return text(422, greetingErrorMessage(layout.error));
  }

  const jpg = await renderGreeting(
    new Uint8Array(await background.arrayBuffer()),
    layout.layout,
  );

  return new Response(new Uint8Array(jpg), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": CACHE_CONTROL,
    },
  });
}
