/**
 * "Cumpleaños" at `/birthdays`: the active clients whose birthday falls in the
 * period chosen by the URL, grouped by day, with the period navigation and the company filter. `view`, `date` and `internalCompany`
 * are read from the URL; invalid values use their defaults (week, today, all companies).
 *
 * @see SPEC 08, "Screen"
 */
import type { Metadata } from "next";

import { parseDate, parseView } from "@/lib/birthday-params";
import { listBirthdayClients, listSelectableCompanies } from "@/lib/db/clients";
import { listGreetingSends } from "@/lib/db/email-log";
import { listAllActiveTemplates } from "@/lib/db/templates";
import type { Audience } from "@/lib/domain/template-audience";
import {
  getPeriod,
  monthsInPeriod,
  type BirthdayView,
} from "@/lib/domain/birthday-period";
import { periodTitle } from "@/lib/domain/birthday-labels";
import { groupByBirthday } from "@/lib/domain/birthdays";
import { birthdayKey, summarizeByBirthday } from "@/lib/domain/greeting-sends";
import { todayInMexico } from "@/lib/domain/mexico-date";
import { templateWarning } from "@/lib/domain/template-selection";
import { parseCompanyParam } from "@/lib/list-params";

import { BirthdayFilter } from "./_components/birthday-filter";
import { BirthdayList, type ListedDay } from "./_components/birthday-list";
import { PeriodNav } from "./_components/period-nav";

/** Page title shown in the browser tab. */
export const metadata: Metadata = {
  title: "Cumpleaños · InnovaBirthday",
};

/** Message for an empty period, by view, when no company filter is applied. */
const EMPTY_MESSAGES: Record<BirthdayView, string> = {
  day: "No hay cumpleaños este día.",
  week: "No hay cumpleaños esta semana.",
  month: "No hay cumpleaños este mes.",
};

/**
 * Renders the Cumpleaños list for the period in the URL.
 *
 * @param props.searchParams - The URL parameters, as a promise (Next.js 16).
 */
export default async function BirthdaysPage(props: PageProps<"/birthdays">) {
  const params = await props.searchParams;
  const today = todayInMexico();
  const view = parseView(params.view) ?? "week";
  const date = parseDate(params.date, today);
  const internalCompany = parseCompanyParam(params.internalCompany);
  const period = getPeriod(view, date);

  const [clients, templates, companies, sends] = await Promise.all([
    listBirthdayClients({ months: monthsInPeriod(period), internalCompany }),
    listAllActiveTemplates(),
    listSelectableCompanies(),
    listGreetingSends({ from: period.from, to: period.to }),
  ]);
  const summaries = summarizeByBirthday(sends);

  const templatesByCompany = new Map<
    string,
    { audience: Audience; config: unknown }[]
  >();
  for (const template of templates) {
    const list = templatesByCompany.get(template.internal_company_id) ?? [];
    templatesByCompany.set(template.internal_company_id, [...list, template]);
  }

  const days: ListedDay[] = groupByBirthday(clients, period).map((day) => ({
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

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Cumpleaños</h1>
      <PeriodNav
        view={view}
        date={date}
        internalCompany={internalCompany}
        today={today}
        title={periodTitle(view, period)}
      />
      <BirthdayFilter
        view={view}
        date={date}
        internalCompany={internalCompany}
        companies={companies.internal}
      />
      <BirthdayList
        days={days}
        today={today}
        back={{ view, date, internalCompany }}
        emptyMessage={
          internalCompany
            ? "No hay cumpleaños de esta empresa en este periodo."
            : EMPTY_MESSAGES[view]
        }
      />
    </div>
  );
}
