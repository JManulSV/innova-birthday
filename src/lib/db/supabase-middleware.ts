/**
 * Supabase session refresh for the request interceptor (`src/proxy.ts`).
 * Reads the session cookies, refreshes expired tokens and writes the new
 * cookies to the response, so Server Components always see a fresh session.
 */
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { env } from "@/lib/env";

/** Result of refreshing the session for one request. */
export type SessionUpdate = {
  /** Response that carries the refreshed session cookies. */
  response: NextResponse;
  /** The signed-in user, or `null` when there is no valid session. */
  user: User | null;
};

/**
 * Refreshes the Supabase session for an incoming request.
 *
 * @param request - The incoming request.
 * @returns The response to continue with (holding any refreshed cookies) and the user.
 */
export async function updateSession(
  request: NextRequest,
): Promise<SessionUpdate> {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // Refreshed cookies go on the request (for this render) and on the
          // response (for the browser).
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // Supabase asks that responses with auth cookies are never cached.
          for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Must run before the response is returned: it triggers the token refresh.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { response, user };
}
