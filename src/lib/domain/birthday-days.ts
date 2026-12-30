/**
 * The birthdays of a period, day by day, with the send status and the template
 * warning of each one. The Cumpleaños screen and the weekly summary both use
 * it, so they always show the same. Pure functions: the caller loads the data.
 *
 * @see BR-04, BR-05, BR-06, BR-07
 * @see SPEC 10, "Domain functions"
 */
import type { BirthdayPeriod } from "./birthday-period";
import { groupByBirthday } from "./birthdays";
import {
  birthdayKey,
  summarizeByBirthday,
  type GreetingSend,
} from "./greeting-sends";
import type { Audience } from "./template-audience";
import { templateWarning, type Gender } from "./template-selection";

/** One birthday, ready to show. */
export type BirthdayEntry = {
  /** Id of the client. */
  id: string;
  fullName: string;
  internalCompany: string;
  clientCompany: string | null;
  /** Whether this birthday's greeting was sent, or `null` when never tried. */
  send: "sent" | "failed" | null;
  /** Why the greeting cannot be made, or `null` when it can. */
  warning: "no-template" | "no-texts" | null;
};

/** One day with birthdays, as `YYYY-MM-DD`. */
export type BirthdayDay = { date: string; clients: BirthdayEntry[] };

/** The client fields the list needs, named as in the database. */
export type BirthdayClient = {
  id: string;
  full_name: string;
  birth_date: string;
  gender: Gender;
  internal_company_id: string;
  internal_company: { name: string };
  client_company: { name: string } | null;
};

/** The template fields the list needs, named as in the database. */
export type BirthdayTemplate = {
  internal_company_id: string;
  audience: Audience;
  config: unknown;
};

/**
 * Builds the days with birthdays of a period.
 *
 * @param params.clients - Active clients, in the order to show inside a day.
 *   The ones whose birthday is outside the period are left out.
 * @param params.period - The period to list.
 * @param params.templates - The active templates of every internal company.
 * @param params.sends - The greeting sends of the period.
 * @returns One entry per day with at least one birthday, in date order.
 */
export function buildBirthdayDays({
  clients,
  period,
  templates,
  sends,
}: {
  clients: BirthdayClient[];
  period: BirthdayPeriod;
  templates: BirthdayTemplate[];
  sends: GreetingSend[];
}): BirthdayDay[] {
  const summaries = summarizeByBirthday(sends);
  const templatesByCompany = groupByCompany(templates);

  return groupByBirthday(clients, period).map((day) => ({
    date: day.date,
    clients: day.clients.map((client) => ({
      id: client.id,
      fullName: client.full_name,
      internalCompany: client.internal_company.name,
      clientCompany: client.client_company?.name ?? null,
      send: summaries.get(birthdayKey(client.id, day.date))?.status ?? null,
      warning: templateWarning(
        client.gender,
        templatesByCompany.get(client.internal_company_id) ?? [],
      ),
    })),
  }));
}

/**
 * Groups templates by their internal company.
 *
 * @param templates - Templates of any company.
 * @returns The templates keyed by internal company id.
 */
function groupByCompany(
  templates: BirthdayTemplate[],
): Map<string, BirthdayTemplate[]> {
  const groups = new Map<string, BirthdayTemplate[]>();
  for (const template of templates) {
    const group = groups.get(template.internal_company_id) ?? [];
    groups.set(template.internal_company_id, [...group, template]);
  }
  return groups;
}
