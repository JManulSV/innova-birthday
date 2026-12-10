/**
 * Server Actions shared by every page in the protected `(app)` layout.
 */
"use server";

import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/db/supabase-server";

/**
 * Signs the user out ("Cerrar sesión") and redirects to `/login`.
 * Without a session it only redirects.
 *
 * @throws The Supabase error when the session cannot be ended.
 */
export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;

  redirect("/login");
}
