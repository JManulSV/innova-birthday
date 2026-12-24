/**
 * Home page `/`: sends the user to Cumpleaños, the first section of the app
 * and the page they land on after signing in.
 *
 * @see SPEC 08, "Scope"
 */
import { redirect } from "next/navigation";

/** Redirects to the Cumpleaños screen with its default state (current week). */
export default function HomePage() {
  redirect("/birthdays");
}
