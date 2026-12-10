/**
 * Session checks for server code. Pages, layouts and Server Actions call
 * these instead of trusting the request interceptor alone.
 */
import "server-only";

import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";

/**
 * Returns the signed-in user, checked against Supabase Auth.
 *
 * @returns The user, or `null` when there is no valid session.
 * @throws The Supabase error when Supabase Auth cannot be reached.
 */
export async function getUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  // An unreachable Auth server is an outage, not a signed-out user.
  if (isAuthRetryableFetchError(error)) throw error;

  return data.user;
}

/**
 * Returns the signed-in user, or redirects to `/login` when there is none.
 *
 * @returns The signed-in user.
 */
export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/login");

  return user;
}
