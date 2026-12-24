# SPEC 08 — Birthdays screen

> **Status:** Implemented
> **Depends on:** SPEC 04, SPEC 06, SPEC 07
> **Date:** 2026-12-23
> **Objective:** Let signed-in users see which active clients have a birthday on a day, in a week or in a month, and open the greeting of each one with the year of that birthday.

## Why this spec exists

It opens Stage 3 ([roadmap](../docs/roadmap.md)). The roadmap planned one spec, `08-manual-send`, with four areas: the screen, the email, the send history and the recipient. This spec takes only the screen. It is useful without email, because a greeting can already be downloaded, and it does not wait for the Resend account. Sending goes in `09-manual-send`.

It also corrects a case that spec 07 left open. A greeting prints the current year. In December 2026, the greeting of a client whose birthday is January 2 would say "2 de enero de 2026". From this screen it says 2027.

## Scope

**In:**

- The **Cumpleaños** section at `/birthdays`, first in the side menu.
- `/` redirects to `/birthdays`, so it becomes the home page after login.
- Three views: **Día**, **Semana** (Monday to Sunday) and **Mes** (day 1 to the last day). Week and month include the days that already passed. The default is the current week.
- Navigation to the previous and next period, and a **Hoy** button that goes back to the period with today.
- Birthdays grouped by day, with today highlighted.
- A filter by internal company, which stays when the view or the period changes.
- A "Sin plantilla" or "Sin textos" badge on each client whose greeting cannot be made for that reason.
- **Ver felicitación** on each client. It opens the greeting page of spec 07 with the year of that birthday and a link back to the same view.
- The greeting page and its image route accept a year. Without one, they use the current year as today.
- Updates to the global documents that this spec changes, with their `docs/es/` copies.

**Out of scope (for future specs):**

- Sending the greeting by email, the send history, the recipient setting, and the "already sent" warning (`09-manual-send`).
- Marking business days, weekends or holidays (`11-holidays`).
- Search by name and the client company filter. The Clientes screen already has them.
- Thumbnails of the greetings in the list, or a dialog to view them.
- Checking in the list whether a name fits or the background file exists. The greeting page shows those errors.
- A calendar grid.
- Showing the age or the birth year.
- Exporting the list, or downloading several greetings at once.

## Data model

No table, column or migration changes. The query uses the generated column `clients.birth_month` (spec 04).

### URL parameters

`/birthdays?view=week&date=2026-12-23&internalCompany=<uuid>`

| Parameter | Values | Missing or invalid |
|---|---|---|
| `view` | `day`, `week`, `month` | `week` |
| `date` | A real date `YYYY-MM-DD`, with a year from 2000 to 2100. Any date inside the period | Today in Mexico |
| `internalCompany` | UUID | All companies |

`/clients/[id]/greeting?year=2027&view=week&date=2026-12-28&internalCompany=<uuid>`

- `year` is the year of the birthday, a whole number from 2000 to 2100. Missing or invalid means the current year in Mexico.
- `view`, `date` and `internalCompany` are only used to build the link back. Without a valid `view`, the link is not shown. This is the case when the page is opened from Clientes.

`/clients/[id]/greeting/image?year=2027&download=1` follows the same rule for `year`.

### Domain functions

Pure, in `src/lib/domain/`, with tests:

```ts
// birthday-period.ts
type BirthdayView = "day" | "week" | "month";
type BirthdayPeriod = { from: string; to: string };          // YYYY-MM-DD, both included
getPeriod(view: BirthdayView, date: string): BirthdayPeriod
shiftDate(view: BirthdayView, date: string, step: -1 | 1): string
monthsInPeriod(period: BirthdayPeriod): number[]             // 1 to 12, without repeats

// birthdays.ts
birthdayInYear(birthDate: string, year: number): string      // BR-05
birthdayInPeriod(birthDate: string, period: BirthdayPeriod): string | null   // BR-04
groupByBirthday<T extends { birth_date: string }>(clients: T[], period: BirthdayPeriod):
  { date: string; clients: T[] }[]

// birthday-labels.ts
periodTitle(view: BirthdayView, period: BirthdayPeriod): string
dayHeading(date: string): string                             // "Lunes 28 de diciembre"

// template-selection.ts (added)
templateWarning(gender: Gender, activeTemplates: { audience: Audience; config: unknown }[]):
  "no-template" | "no-texts" | null
```

Rules:

- Date arithmetic uses UTC dates built from the string, never the server's time zone.
- `shiftDate` moves 1 day or 7 days. For a month, it returns day 1 of the previous or next month, so January 31 never skips February.
- `birthdayInYear("1992-02-29", 2027)` is `2027-02-28`; for 2028 it is `2028-02-29`.
- `birthdayInPeriod` tries the years of `from` and `to`, because a week can cover two years. A date on or before the birth date is not a birthday.
- `groupByBirthday` returns only days with birthdays, in date order. Inside a day it keeps the order it received.
- `templateWarning` uses `selectTemplate` and `parseTemplateConfig`, the same functions as the real greeting ([BR-06](../docs/business-rules.md#br-06-template-selection)).
- `birthday-labels.ts` uses the `MONTHS` list of `greeting-text.ts`, which becomes exported.

### Birthday parameters

`src/lib/birthday-params.ts`, pure, with tests:

```ts
parseView(raw): BirthdayView | undefined                     // each caller decides the default
parseDate(raw, today: string): string
parseBirthdayYear(raw, currentYear: number): number
buildBirthdaysHref({ view, date, internalCompany? }): string
buildGreetingHref(clientId, year, { view, date, internalCompany? }): string
```

`parseCompanyParam` exists today in two pages, `clients/page.tsx` and `templates/page.tsx`. This screen would be the third copy, so it moves to `src/lib/list-params.ts` with its tests, and the three pages import it.

### Data access

```ts
// src/lib/db/clients.ts
listBirthdayClients({ months: number[], internalCompany?: string }): Promise<ClientRow[]>

// src/lib/db/templates.ts
listAllActiveTemplates(): Promise<Pick<Tables<"templates">, "internal_company_id" | "audience" | "config">[]>
```

`listBirthdayClients` returns the active clients ([BR-11](../docs/business-rules.md#br-11-active-clients-only)) whose `birth_month` is in `months`, sorted by `full_name`. The page then keeps those whose birthday falls inside the period. Someone born on February 29 is always greeted in February, so filtering by month never loses them.

Supabase returns 1000 rows at most (`max_rows`). The query also asks for the exact count, and throws if it is higher than the rows received. A birthday is never left out silently.

### Year of the greeting

`src/lib/greetings.ts`: `prepareGreeting(client, year)` and `generateGreeting(client, year)` receive the year instead of calling `greetingYear()`. The page and the image route read it with `parseBirthdayYear(raw, greetingYear())`. The Textos preview does not change.

The year does not change the day in the text: a client born on February 29 gets "29 de febrero de 2027", listed under February 28 ([BR-05](../docs/business-rules.md#br-05-february-29)).

### Screen

From top to bottom:

1. Title "Cumpleaños".
2. The view links Día, Semana and Mes, with the current one highlighted. Changing the view keeps the date.
3. The buttons "Anterior", "Hoy" and "Siguiente", and the title of the period.
4. The internal company filter: a GET form like the one in Plantillas, which keeps `view` and `date`. It offers the active internal companies.
5. The number of birthdays, then one block per day. Its heading is `dayHeading`, and today also has a "Hoy" badge and a highlighted border.

Each client shows the full name, the internal company, the client company if any, the warning badge if any, and the "Ver felicitación" link. On a phone each client is a stacked card. The list has no pages: it always shows the whole period.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Menu and page title | "Cumpleaños" |
| Views | "Día", "Semana", "Mes" |
| Navigation | "Anterior", "Hoy", "Siguiente" |
| Period title, day | "Miércoles 23 de diciembre de 2026" |
| Period title, week | "Del 21 al 27 de diciembre de 2026" · "Del 30 de noviembre al 6 de diciembre de 2026" · "Del 28 de diciembre de 2026 al 3 de enero de 2027" |
| Period title, month | "Diciembre de 2026" |
| Filter | "Empresa interna", "Todas las empresas", "Filtrar" |
| Count | "N cumpleaños" (the same word for 1) |
| Badges | "Hoy" · "Sin plantilla" · "Sin textos" |
| Client link | "Ver felicitación" |
| Empty, no filter | "No hay cumpleaños este día." · "No hay cumpleaños esta semana." · "No hay cumpleaños este mes." |
| Empty, with filter | "No hay cumpleaños de esta empresa en este periodo." |
| Greeting page, link back | "Volver a Cumpleaños" |

### Resulting structure

```
src/
  app/(app)/
    page.tsx                                redirects to /birthdays
    layout.tsx                              + "Cumpleaños", first in the menu
    birthdays/
      page.tsx, loading.tsx
      _components/
        period-nav.tsx                      views, Anterior / Hoy / Siguiente, title
        birthday-filter.tsx                 internal company filter
        birthday-list.tsx                   day blocks, client rows and badges
    clients/
      page.tsx                              imports parseCompanyParam
      [id]/greeting/page.tsx                + year and link back
      [id]/greeting/image/route.ts          + year
    templates/page.tsx                      imports parseCompanyParam
  lib/
    birthday-params.ts, birthday-params.test.ts
    list-params.ts, list-params.test.ts     + parseCompanyParam
    greetings.ts, greetings.test.ts         year as a parameter
    domain/
      birthday-period.ts, birthdays.ts, birthday-labels.ts     each with its .test.ts
      template-selection.ts, template-selection.test.ts        + templateWarning
      greeting-text.ts                      exports MONTHS
    db/
      clients.ts                            + listBirthdayClients
      templates.ts                          + listAllActiveTemplates
```

## Implementation plan

1. **Periods and birthdays.** Create `birthday-period.ts` and `birthdays.ts` with tests. The tests cover: the week of a Monday, a Wednesday and a Sunday; a week across two months and across two years; February of a leap and a non-leap year; month steps from January 31; the BR-05 table; the January 2 case of BR-04; a date before the birth. Check: `npm test` passes.
2. **Labels, warning and parameters.** Create `birthday-labels.ts` and `birthday-params.ts`, add `templateWarning`, and move `parseCompanyParam`, all with tests. The tests include every period title in Interface text, the BR-06 table, and invalid URL values. Check: `npm test` passes, and the filters of Clientes and Plantillas work as before.
3. **Year of the greeting.** Change `prepareGreeting`, `generateGreeting`, the greeting page and the image route. Check: `?year=2027` shows 2027 on the page and in the downloaded file; without it, or with `?year=abc`, the current year appears.
4. **Data access and list.** Add `listBirthdayClients` and `listAllActiveTemplates`. Create `/birthdays` with its day blocks, count, badges, empty states and skeleton. Check: with the seed, `/birthdays?view=month&date=2027-02-01` shows 4 birthdays: three on February 15, and "Cliente de prueba 14" on February 28.
5. **Navigation and filter.** Create `period-nav.tsx` and `birthday-filter.tsx`. Check: go from December 2026 to January 2027 and back with "Hoy"; filter by "Empresa interna 02" and change the view and the period without losing the filter.
6. **Link to the greeting and back.** Add "Ver felicitación" with `buildGreetingHref`, and "Volver a Cumpleaños" on the greeting page. Check: open a January 2027 greeting from December 2026, see the year 2027, and return to the same view, date and filter. From Clientes, the link back does not appear.
7. **Home and menu.** Add the menu link and the redirect from `/`. Check: after login the current week opens.
8. **Documentation.** Update each document and its `docs/es/` copy, bumping the version and adding a "Changes" line:
   - `docs/product-spec.md`: Stage 3 records what this spec decides, and that it is split in two specs. In §6, the greeting year is the year of the birthday when it is opened from Cumpleaños.
   - `docs/business-rules.md`: BR-15 (the year of the greeting), and a new BR-16 with the periods of the screen.
   - `docs/architecture.md`: §3 folders.
   - `docs/ui-ux.md`: §2 (home is Cumpleaños; views Día, Semana, Mes) and §3 (lists by period: no pages, period navigation, and a direct link when a row has one action).
   - `docs/roadmap.md`: Stage 3 has `08-birthdays-screen` and `09-manual-send`; the later planned specs move up by one (`10-summaries-history-settings`, `11-holidays`, `12-daily-greeting`, `13-import`). The Resend account and the resend policy block only `09`.
   - `docs/database.md`: the open question that names `08-manual-send` now names `09-manual-send`.
   - `docs/glossary.md`: the year in "Felicitación". This file is bilingual and has no copy.

   Check: the Spanish copies match the English ones, and no planned spec keeps its old number outside the "Changes" lines.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [x] After login, and when opening `/`, the user lands on `/birthdays` with the current week.
- [x] "Cumpleaños" is the first link of the side menu, on desktop and on mobile.
- [x] "Semana" covers Monday to Sunday and "Mes" covers day 1 to the last day, including the days that already passed.
- [x] "Anterior" and "Siguiente" move one day, week or month according to the view. "Hoy" returns to the period with today and keeps the view.
- [x] From December 2026, "Siguiente" in the month view shows "Enero de 2027".
- [x] The week of 2026-12-28 shows the title "Del 28 de diciembre de 2026 al 3 de enero de 2027" and includes a client born on 1990-01-02, under "Sábado 2 de enero".
- [x] "Ver felicitación" for that client shows an image with "2 de enero de 2027", and "Descargar" saves the same image.
- [x] Opening the greeting of that client from Clientes shows the current year and no "Volver a Cumpleaños" link.
- [x] "Volver a Cumpleaños" returns to the same view, date and company filter.
- [x] With the seed, February 2027 lists "Cliente de prueba 14" (born 1992-02-29) on February 28, and February 2028 lists it on February 29.
- [x] Inactive clients do not appear.
- [ ] Today's block has the "Hoy" badge, using the date in Mexico and not the server's.
- [x] The company filter shows only clients of that company and survives changing the view and the period.
- [x] A client whose company has no template for them shows "Sin plantilla". One whose selected template has no texts shows "Sin textos". The others show no badge.
- [ ] Each view shows its own empty message, and a different one when the filter is applied.
- [x] An invalid `view`, `date`, `internalCompany` or `year` uses its default, with no error page.
- [x] No age or birth year appears on the screen.
- [x] `/birthdays` without a session redirects to `/login`.
- [x] On a phone-width screen the list shows stacked cards and nothing scrolls sideways.
- [x] `npm test` covers every function in Domain functions and Birthday parameters, plus `parseCompanyParam`.
- [x] Every created or changed module and exported symbol has its TSDoc comment (vendored `src/components/ui/` excluded).
- [x] The documents in step 8 and their `docs/es/` copies are updated.

## Decisions

Items marked *(my decision)* were not asked during the definition and should be checked when reviewing this spec.

- **Yes:** split Stage 3 into the screen (this spec) and the sending (`09-manual-send`). **No:** one spec, which mixes four areas and waits for the Resend account.
- **Yes:** full calendar weeks and months, past days included. They match the summaries ([BR-09](../docs/business-rules.md#br-09-monthly-summary), [BR-10](../docs/business-rules.md#br-10-weekly-summary)) and show a birthday that was missed. **No:** only from today on. **No:** the next 7 and 30 days, which do not match the summaries.
- **Yes:** previous and next periods. **No:** only the current one, which hides January until it starts.
- **Yes:** the greeting carries the year of the birthday when opened from this screen. **No:** always the current year, which is wrong for January greetings prepared in December.
- **Yes:** from Clientes the greeting keeps the current year, because there is no birthday date to take it from.
- **Yes:** the existing greeting page. **No:** a dialog, a second way to see the same thing. **No:** thumbnails, because each image is generated on demand and a full month would load slowly.
- **Yes:** badges for a missing template or missing texts, so they are fixed before the birthday. They cost one extra query. **No:** checking that each name fits, which means measuring every text on each visit.
- **Yes:** only the internal company filter. **No:** search and client company, already in Clientes.
- **Yes:** the week as the default view. **No:** the day, which is often empty. **No:** the month, where today is harder to find.
- **Yes:** the first view is called "Día", not "Hoy" as in the older documents, because it can show another day. "Hoy" is the button that returns. *(my decision)*
- **Yes:** only days with birthdays are listed. **No:** empty days, which make the month long. *(my decision)*
- **Yes:** the whole period with no pages. A page break could hide a birthday. *(my decision)*
- **Yes:** the birthdays are calculated in TypeScript from the clients of the month. **No:** a Postgres function, which would repeat the February 29 rule in SQL. *(my decision)*
- **Yes:** an error when the query is cut at 1000 rows. **No:** showing an incomplete list. *(my decision)*
- **Yes:** the link sends the year, not the full date. The rest comes from the birth date, so the two can never disagree. *(my decision)*
- **Yes:** years from 2000 to 2100 in the URL. It avoids strange dates and has no practical effect. *(my decision)*

## Risks

| Risk | Mitigation |
|---|---|
| The server's time zone moves "today" or a week by one day | Dates are strings, "today" comes from `todayInMexico`, and the arithmetic is in UTC, with tests |
| More than 1000 active clients share the birth months of a period | The query throws instead of hiding clients; if it happens, it is loaded in parts |
| The list shows no badge but the page shows an error (long name, missing background) | Accepted: the badge covers only the template and its texts, and the page explains the rest |
| The greeting of a February 29 client says "29 de febrero" but is listed on the 28th | It is the rule of BR-05, decided in spec 07 |
| Someone opens a January greeting from Clientes in December and gets the current year | The Cumpleaños screen is the home page and the recommended path; `09-manual-send` sends from there |

## What is **not** in this spec

- Sending greetings, send history, recipient setting or the "already sent" warning.
- Business days, weekends or holidays.
- Search by name or client company filter.
- Thumbnails, a greeting dialog or a calendar grid.
- Age or birth year.
- Exporting or downloading several greetings.

Each one of those, if it lands, goes in its own spec.
