/**
 * Request interceptor (Next.js 16 "proxy", formerly "middleware").
 * Refreshes the Supabase session and redirects:
 * - requests without a session to `/login`;
 * - requests for `/login` with a session to `/`.
 * Two exceptions answer 401 themselves: background images (SPEC 06), and the
 * scheduled task, which has no session and is authorized with a secret (SPEC 10).
 * Authorization is checked again in pages and actions (`requireUser()`).
 */
import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/db/supabase-middleware";

const LOGIN_PATH = "/login";

/** Background images: their route checks the session and answers 401 itself. */
const BACKGROUNDS_PREFIX = "/templates/backgrounds/";

/** Scheduled tasks: their route checks `CRON_SECRET`, and there is no session. */
const CRON_PREFIX = "/api/cron/";

/**
 * Runs before every matched request.
 *
 * @param request - The incoming request.
 * @returns The request continued with fresh session cookies, or a redirect.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith(CRON_PREFIX)) return NextResponse.next();

  const { response, user } = await updateSession(request);
  if (pathname.startsWith(BACKGROUNDS_PREFIX)) return response;

  const isLoginPage = pathname === LOGIN_PATH;

  if (!user && !isLoginPage)
    return redirectWithCookies(request, response, LOGIN_PATH);
  if (user && isLoginPage) return redirectWithCookies(request, response, "/");

  return response;
}

/**
 * Builds a redirect that keeps the session cookies the refresh just wrote,
 * so the browser does not lose them.
 */
function redirectWithCookies(
  request: NextRequest,
  sessionResponse: NextResponse,
  path: string,
): NextResponse {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  for (const cookie of sessionResponse.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

/** Runs on every path except static files and image assets. */
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
