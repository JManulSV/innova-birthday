/**
 * Supabase client for server code (Server Components, Server Actions and
 * Route Handlers). It keeps the user's session in cookies and uses the public
 * anon key, so every query runs as the signed-in user under RLS.
 */
import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import type { Database } from "@/lib/db/database.types";
import { env } from "@/lib/env";

/**
 * Creates a Supabase client bound to the current request's cookies.
 * Create one per request; do not share it between requests.
 *
 * @returns A typed Supabase client acting as the signed-in user (or anonymous).
 */
export async function createSupabaseServerClient(): Promise<
  SupabaseClient<Database>
> {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components cannot set cookies. This is safe to ignore
            // because the request interceptor refreshes the session cookies
            // on every request before the page renders.
          }
        },
      },
    },
  );
}
