/**
 * "Ajustes" at `/settings`: the recipient email of the greeting emails (SPEC 09).
 */
import type { Metadata } from "next";

import { getNotifyEmail } from "@/lib/db/settings";

import { SettingsForm } from "./_components/settings-form";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Ajustes · InnovaBirthday",
};

/** Loads the saved recipient and renders the form with it. */
export default async function SettingsPage() {
  const notifyEmail = await getNotifyEmail();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Ajustes</h1>
      <SettingsForm defaultEmail={notifyEmail ?? ""} />
    </div>
  );
}
