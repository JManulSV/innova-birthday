/**
 * Storage access for template backgrounds (the private `template-backgrounds`
 * bucket). Uses the signed-in user's session, so the Storage policies of SPEC 06
 * apply. Objects are never overwritten: each upload gets a new name.
 *
 * @see SPEC 06, "Files in Storage"
 */
import "server-only";

import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/db/database.types";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import type { BackgroundType } from "@/lib/domain/template-background";

/** Name of the private Storage bucket that holds the backgrounds. */
const BUCKET = "template-backgrounds";

/**
 * Stores a background under a new random name, with its content type.
 * Call it before writing the template row; if the row fails, remove the file.
 *
 * @param bytes - The validated file bytes.
 * @param type - The content type checked by `checkBackground`.
 * @returns The new object name, to store in `background_path`.
 * @throws The Storage error when the upload fails.
 */
export async function uploadBackground(
  bytes: Uint8Array,
  type: BackgroundType,
): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const path = randomUUID();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: type, upsert: false });
  if (error) throw error;

  return path;
}

/**
 * Downloads a background, for the route that serves it.
 *
 * @param path - Object name stored in `background_path` (validate it before calling).
 * @param db - Supabase client to download with; the signed-in user's session
 *   when not given. The scheduled task passes the service role client (SPEC 13).
 * @returns The file, or `null` when the object does not exist.
 * @throws The Storage error for any failure other than a missing object.
 */
export async function downloadBackground(
  path: string,
  db?: SupabaseClient<Database>,
): Promise<Blob | null> {
  const supabase = db ?? (await createSupabaseServerClient());
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) {
    if (error.statusCode === "404" || error.status === 404) return null;
    throw error;
  }

  return data;
}

/**
 * Checks that a background object still exists, without downloading it. Used
 * before a greeting is made, so a missing file is reported as
 * `background-missing` on the page too.
 *
 * @param path - Object name stored in `background_path` (validate it before calling).
 * @param db - Supabase client to check with; the signed-in user's session when
 *   not given. The scheduled task passes the service role client (SPEC 13).
 * @returns `true` when the object exists, `false` when it is missing.
 * @throws The Storage error when the check fails for a reason other than a missing object.
 */
export async function backgroundExists(
  path: string,
  db?: SupabaseClient<Database>,
): Promise<boolean> {
  const supabase = db ?? (await createSupabaseServerClient());
  // A missing object comes back as `false` together with its "not found" error.
  // The client throws every other failure, so the error is not checked here.
  const { data } = await supabase.storage.from(BUCKET).exists(path);

  return data;
}

/**
 * Removes background objects. Called after their template rows are deleted
 * (or replaced). A failure is logged and never thrown: the row is the source
 * of truth, and a leftover file is not reachable from the app.
 *
 * @param paths - Object names to remove. An empty list does nothing.
 * @returns Nothing; the caller always continues.
 */
export async function removeBackgrounds(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.storage.from(BUCKET).remove(paths);
    if (error) {
      console.error("Could not remove template backgrounds", { paths, error });
    }
  } catch (error) {
    console.error("Could not remove template backgrounds", { paths, error });
  }
}
