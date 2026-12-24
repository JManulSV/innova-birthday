/**
 * The greeting of a client as JPG. With `?download=1` the file is sent as an
 * attachment named after the client. Server only.
 *
 * @see SPEC 07, "Route handlers"
 */
import { z } from "zod";

import { getUser } from "@/lib/auth";
import { parseBirthdayYear } from "@/lib/birthday-params";
import { getClient } from "@/lib/db/clients";
import {
  greetingErrorMessage,
  greetingFileName,
} from "@/lib/domain/greeting-error";
import { greetingYear } from "@/lib/domain/mexico-date";
import { generateGreeting } from "@/lib/greetings";

/** The greeting is never kept by the browser or a cache. */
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
 * Returns the greeting image of a client.
 *
 * @param request - The request; `year` is the year of the birthday (current year when
 *   missing or invalid) and `download=1` asks for an attachment.
 * @param context.params - The client id, as a promise (Next.js 16).
 * @returns The JPG; 401 without a session; 404 for an unknown client; 422 with
 *   the message of a `GreetingError`.
 * @see SPEC 07, "Route handlers"
 */
export async function GET(
  request: Request,
  context: RouteContext<"/clients/[id]/greeting/image">,
): Promise<Response> {
  const user = await getUser();
  if (!user) return text(401, "No autorizado.");

  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return text(404, "No se encontró el cliente.");
  }

  const client = await getClient(id);
  if (!client) return text(404, "No se encontró el cliente.");

  const year = parseBirthdayYear(
    new URL(request.url).searchParams.get("year") ?? undefined,
    greetingYear(),
  );
  const greeting = await generateGreeting(client, year);
  if (!greeting.ok) {
    return text(422, greetingErrorMessage(greeting.error));
  }

  const headers: Record<string, string> = {
    "Content-Type": "image/jpeg",
    "Cache-Control": CACHE_CONTROL,
  };
  if (new URL(request.url).searchParams.get("download") === "1") {
    headers["Content-Disposition"] =
      `attachment; filename="${greetingFileName(client.full_name)}"`;
  }

  return new Response(new Uint8Array(greeting.image), { headers });
}
