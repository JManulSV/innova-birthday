/**
 * Serves the background image of a template. The bucket is private, so the
 * route checks the session itself and answers 401 without one (the proxy lets
 * this path through for that reason). Object names are never reused, so the
 * response can be cached for a year on the browser.
 *
 * @see SPEC 06, "Files in Storage"
 */
import { z } from "zod";

import { getUser } from "@/lib/auth";
import { downloadBackground } from "@/lib/db/template-backgrounds";

/** Cache for a background: private to the browser, and never revalidated. */
const CACHE_CONTROL = "private, max-age=31536000, immutable";

/**
 * Builds the 404 answer for an invalid or unknown object name.
 *
 * @returns A plain 404 response in Spanish.
 */
function notFound(): Response {
  return new Response("No se encontró el fondo.", { status: 404 });
}

/**
 * Returns the background image stored under `path`.
 *
 * @param _request - The incoming request (unused).
 * @param context.params - The object name from the URL, as a promise (Next.js 16).
 * @returns The image with its content type, 401 without a session, or 404 when
 *   the name is not a UUID or no object has it.
 * @throws The Storage error when the download fails for a reason other than a missing object.
 */
export async function GET(
  _request: Request,
  context: RouteContext<"/templates/backgrounds/[path]">,
): Promise<Response> {
  const user = await getUser();
  if (!user) return new Response("No autorizado.", { status: 401 });

  const { path } = await context.params;
  const validPath = z.uuid().safeParse(path);
  if (!validPath.success) return notFound();

  const file = await downloadBackground(validPath.data);
  if (!file) return notFound();

  return new Response(file, {
    headers: {
      "Content-Type": file.type || "application/octet-stream",
      "Cache-Control": CACHE_CONTROL,
    },
  });
}
