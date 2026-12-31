/**
 * The greeting of one client: the template chosen for them, their texts, and
 * the final image. The clients page and the image route both use it. Server only.
 *
 * `prepareGreeting` checks in order: the client is active (BR-11), a template is
 * selected (BR-06), its texts are configured, the texts fit, and its background
 * file exists. It never falls back to another template.
 *
 * @see SPEC 07, "Greeting of a client"
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { ClientRow } from "@/lib/db/clients";
import type { Database } from "@/lib/db/database.types";
import {
  backgroundExists,
  downloadBackground,
} from "@/lib/db/template-backgrounds";
import { listActiveTemplates } from "@/lib/db/templates";
import type { GreetingError } from "@/lib/domain/greeting-error";
import { parseTemplateConfig } from "@/lib/domain/template-config";
import { selectTemplate } from "@/lib/domain/template-selection";
import {
  layoutGreeting,
  renderGreeting,
  type GreetingLayout,
} from "@/lib/images/greeting-image";

/** A greeting ready to draw, or the reason it cannot be made. */
export type PreparedGreeting =
  | {
      ok: true;
      template: { id: string; name: string; backgroundPath: string };
      layout: GreetingLayout;
    }
  | { ok: false; error: GreetingError; templateId?: string };

/**
 * Chooses the template of a client and fits their texts, without drawing the image.
 *
 * @param client - The client, with the columns of `getClient`.
 * @param year - The year of the birthday printed in the greeting.
 * @param db - Supabase client to read with; the signed-in user's session when
 *   not given. The scheduled task passes the service role client (SPEC 13).
 * @returns The template and the fitted layout, or the error and, when a
 *   template was chosen, its id (to link to its Textos page). `background-missing`
 *   when the background file of the template is gone.
 * @throws The Supabase error when a query fails.
 * @see BR-06, BR-11
 */
export async function prepareGreeting(
  client: ClientRow,
  year: number,
  db?: SupabaseClient<Database>,
): Promise<PreparedGreeting> {
  if (!client.active) return { ok: false, error: "client-inactive" };

  const templates = await listActiveTemplates(client.internal_company_id, db);
  const template = selectTemplate(client.gender, templates);
  if (!template) return { ok: false, error: "no-template" };

  const config = parseTemplateConfig(template.config);
  if (!config) return { ok: false, error: "no-texts", templateId: template.id };

  const layout = await layoutGreeting(config, {
    fullName: client.full_name,
    birthDate: client.birth_date,
    year,
  });
  if (!layout.ok) {
    return { ok: false, error: layout.error, templateId: template.id };
  }

  if (!(await backgroundExists(template.background_path, db))) {
    return { ok: false, error: "background-missing", templateId: template.id };
  }

  return {
    ok: true,
    template: {
      id: template.id,
      name: template.name,
      backgroundPath: template.background_path,
    },
    layout: layout.layout,
  };
}

/**
 * Makes the final greeting image of a client.
 *
 * @param client - The client, with the columns of `getClient`.
 * @param year - The year of the birthday printed in the greeting.
 * @param db - Supabase client to read with; the signed-in user's session when
 *   not given. The scheduled task passes the service role client (SPEC 13).
 * @returns The JPG bytes, or the error to show.
 * @throws The Storage or Supabase error when a query fails for another reason.
 * @see SPEC 07, "Greeting of a client"
 */
export async function generateGreeting(
  client: ClientRow,
  year: number,
  db?: SupabaseClient<Database>,
): Promise<{ ok: true; image: Buffer } | { ok: false; error: GreetingError }> {
  const prepared = await prepareGreeting(client, year, db);
  if (!prepared.ok) return { ok: false, error: prepared.error };

  const background = await downloadBackground(
    prepared.template.backgroundPath,
    db,
  );
  if (!background) return { ok: false, error: "background-missing" };

  const image = await renderGreeting(
    new Uint8Array(await background.arrayBuffer()),
    prepared.layout,
  );
  return { ok: true, image };
}
