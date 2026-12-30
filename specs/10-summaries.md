# SPEC 10 — Weekly and monthly summaries

> **Status:** Implemented
> **Depends on:** SPEC 06, SPEC 08, SPEC 09
> **Date:** 2026-12-28
> **Objective:** Email the internal recipient a weekly summary every Monday and a monthly summary on day 1, automatically at 11:00 Mexico time and without duplicates.

## Why this spec exists

It opens Stage 4 ([roadmap](../docs/roadmap.md)) and reaches milestone M4: summaries arrive without anyone asking for them. It also creates the daily scheduled task that the automatic greeting reuses in Stage 6.

The roadmap planned one spec, `10-summaries-history`. It is split in two: this one has the summaries, and `11-send-history` has the Historial screen. Each one can be tested and reviewed on its own.

**Vercel facts**, checked in its documentation on 2026-12-28:

- Cron Jobs are "a legacy feature and will be migrated to Schedules in the future". No removal date is published ([source](https://vercel.com/docs/schedules/cron-jobs)).
- Vercel Schedules is in beta on all plans, and its limits may change ([source](https://vercel.com/docs/schedules), [limits](https://vercel.com/docs/schedules/limits)).
- A schedule accepts an IANA time zone. On Hobby, a run starts within the 15 minutes after its time. On Pro, the default is 1 minute ([source](https://vercel.com/docs/schedules/configuration)).
- A failed run of a route is not retried, and a duplicate delivery is possible ([source](https://vercel.com/docs/schedules/concepts)).
- With `CRON_SECRET` set, the request carries `Authorization: Bearer <CRON_SECRET>`. The value is taken when the app is deployed ([source](https://vercel.com/docs/schedules/handle-runs)).

## Prerequisites

- **Spec 09 in `main`.** This spec builds on its send log, its recipient and its Resend wrapper.
- **`CRON_SECRET` in Vercel**, a random string of at least 16 characters, added before the deployment. Without it the app works, but every scheduled run is refused.
- **Resend configured** (`RESEND_API_KEY` and the recipient in Ajustes). The acceptance criteria marked **(Resend)** need it.
- **A production deployment.** The criteria marked **(Production)** can only be checked there.

## Scope

**In:**

- One Vercel schedule, every day at 11:00 America/Mexico_City, that calls `GET /api/cron/daily`.
- The route, protected with `CRON_SECRET`, which decides from today's date in Mexico which summaries are due.
- The weekly summary (E3): the birthdays from Monday to Sunday, with the internal company, the client company, whether the greeting was already sent, and the "Sin plantilla" and "Sin textos" warnings.
- The monthly summary (E4): the total of the month, and each week broken down by internal company, with the name and the birthday of each client.
- A new attempt on the next two days when a summary has no successful send: the weekly one until Wednesday, the monthly one until day 3.
- One row in `email_log` per attempt that reaches Resend, with `period_start`, and a unique index against duplicates.
- One environment variable, `CRON_SECRET`.
- Updates to the global documents that this spec changes, with their `docs/es/` copies.

**Out of scope (for future specs):**

- The Historial screen (`11-send-history`).
- The holiday calendar (`12-holidays`) and the daily greeting (`13-daily-greeting`).
- A button in the app to send a summary, or to repeat one.
- Changing the day or the time of the summaries from Ajustes, or turning them off.
- Other recipients, or a different recipient per summary.
- Greeting images inside the summaries.
- An alert when a summary fails after its last attempt.

## Data model

### Migration `supabase/migrations/<timestamp>_email_log_summaries.sql`

The timestamp must be later than `20261224120000_email_log_settings.sql`.

```sql
alter table email_log
  add column period_start date,             -- weekly (Monday) and monthly (day 1)
  add constraint email_log_period_check
    check (type not in ('weekly','monthly') or period_start is not null);

create unique index email_log_summary_uniq
  on email_log (type, period_start)
  where type in ('weekly','monthly') and status = 'sent';

-- The scheduled task has no user session, so it reads with the service role.
grant select on public.clients, public.internal_companies,
  public.client_companies, public.templates to service_role;
```

- The policies do not change. `authenticated` still only reads `email_log`, and `anon` still has nothing.
- Failed attempts are not limited by the index, so each one keeps its row.

### Environment variable

| Variable | Required | Use |
|---|---|---|
| `CRON_SECRET` | No | Authorizes the scheduled task. At least 16 characters when present. Without it, or when empty, the route answers 401 to everyone |

`src/lib/env.ts` validates it. `.env.example`, both READMEs and `ci.yml` (with a placeholder) include it.

### Schedule

`vercel.json`, a new file at the root:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "schedules": {
    "daily": {
      "schedule": "0 11 * * *",
      "timezone": "America/Mexico_City",
      "path": "/api/cron/daily",
      "requestMethod": "GET"
    }
  }
}
```

It sets no `jitter`, so each plan uses its default. The file must not have a `crons` entry, or the route would run twice.

### Domain functions

Pure, in `src/lib/domain/`, with tests:

```ts
// summary-schedule.ts
type SummaryType = "weekly" | "monthly";
type DueSummary = { type: SummaryType; period: BirthdayPeriod };
dueSummaries(today: string): DueSummary[]              // monthly first

// birthday-period.ts (added)
weeksOfMonth(month: BirthdayPeriod): BirthdayPeriod[]  // Monday to Sunday, trimmed to the month

// birthday-labels.ts (added)
shortWeekTitle(period: BirthdayPeriod): string         // "Del 4 al 10 de enero" · "1 de agosto"

// birthday-days.ts
type BirthdayEntry = {
  id: string; fullName: string; internalCompany: string; clientCompany: string | null;
  send: "sent" | "failed" | null; warning: "no-template" | "no-texts" | null;
};
type BirthdayDay = { date: string; clients: BirthdayEntry[] };
buildBirthdayDays({ clients, period, templates, sends }): BirthdayDay[]

// monthly-breakdown.ts
type MonthWeek = { period: BirthdayPeriod; total: number;
  companies: { name: string; clients: { fullName: string; date: string }[] }[] };
type MonthBreakdown = { total: number; weeks: MonthWeek[] };
breakdownByWeek(days: { date: string; clients: { fullName: string; internalCompany: string }[] }[],
  month: BirthdayPeriod): MonthBreakdown
```

- The weekly summary is due from Monday to Wednesday. Its period is the full calendar week, even when it is sent late.
- The monthly summary is due on days 1, 2 and 3. Its period is the full month.
- `weeksOfMonth` for January 2027 returns 1–3, 4–10, 11–17, 18–24 and 25–31. The weeks always add up to the total of the month.
- `buildBirthdayDays` takes the code that today is inside `birthdays/page.tsx`. The page and the weekly summary both use it, so they can never disagree.
- `breakdownByWeek` includes the weeks with no birthdays, with total 0. Inside a week it lists only the companies with birthdays, by name. Inside a company, the clients go by date and then by name.
- Birthdays follow [BR-04](../docs/business-rules.md#br-04-birthday-target-date), [BR-05](../docs/business-rules.md#br-05-february-29) and [BR-11](../docs/business-rules.md#br-11-active-clients-only).

Examples of `dueSummaries`, which become tests:

| Today | Weekday | Due |
|---|---|---|
| 2026-12-28 | Monday | Weekly 2026-12-28 |
| 2026-12-30 | Wednesday | Weekly 2026-12-28 |
| 2026-12-31 | Thursday | Nothing |
| 2027-01-01 | Friday | Monthly 2027-01-01 |
| 2027-01-03 | Sunday | Monthly 2027-01-01 |
| 2027-02-01 | Monday | Monthly 2027-02-01 and weekly 2027-02-01 |
| 2027-02-04 | Thursday | Nothing |

### Data access

These functions read with the user's session today. Each one gets an optional last parameter, a Supabase client. Without it, they keep using the session.

- `listBirthdayClients` in `clients.ts`
- `listAllActiveTemplates` in `templates.ts`
- `listGreetingSends` in `email-log.ts`
- `getNotifyEmail` in `settings.ts`

The scheduled task passes the client of `createSupabaseAdminClient()`. New in `email-log.ts`:

```ts
hasSentSummary(type: SummaryType, periodStart: string): Promise<boolean>   // service role
```

### Emails

`src/lib/email/summary-email.ts`, pure, with tests:

```ts
buildWeeklySummaryEmail({ period, days, url }): { subject: string; html: string; text: string }
buildMonthlySummaryEmail({ period, breakdown, url }): { subject: string; html: string; text: string }
```

Two pieces of spec 09 move so that every email shares them, with no change in behavior:

- `escapeHtml` moves from `greeting-email.ts` to `src/lib/email/html.ts`.
- The SHA-256 of a message moves from the greeting action to `hashMessage(message)` in `src/lib/email/message-hash.ts`.

**Weekly, text version:**

```
Asunto: Resumen semanal de cumpleaños · Del 4 al 10 de enero de 2027

3 cumpleaños esta semana.

Martes 5 de enero
- María López · Empresa interna 01 · Empresa cliente 03 · Enviada
- Juan Pérez · Empresa interna 02 · Sin plantilla

Sábado 9 de enero
- Ana Ruiz · Empresa interna 01

Ver en InnovaBirthday: <link>
```

The HTML version is a table with the columns Fecha, Cliente, Empresa interna, Empresa cliente and Avisos. Only days with birthdays appear.

**Monthly, text version:**

```
Asunto: Resumen mensual de cumpleaños · Enero de 2027

12 cumpleaños este mes.

Del 1 al 3 de enero: 0

Del 4 al 10 de enero: 3
Empresa interna 01: 2
- María López · Martes 5 de enero
- Ana Ruiz · Sábado 9 de enero
Empresa interna 02: 1
- Juan Pérez · Martes 5 de enero
...

Ver en InnovaBirthday: <link>
```

The HTML version is a table with the columns Empresa interna, Cliente and Fecha. Each week starts with a row that has its dates and its total, followed by one row per client.

- Only the weekly summary has notices. They are "Enviada", "Envío fallido", "Sin plantilla" and "Sin textos", the same words and the same rules as the Cumpleaños list.
- The link is `APP_URL` plus `buildBirthdaysHref`, with the week or month view and the first day of the period.
- Every value is escaped in the HTML. The emails have no attachments, and no email, phone, age or birth year of the clients.

### Scheduled task

`src/app/api/cron/daily/route.ts` exports `GET`:

1. Compare the `Authorization` header with `CRON_SECRET` in constant time. If it does not match, or there is no secret, answer 401 with no detail.
2. Take today's date with `todayInMexico()`.
3. Call `sendDueSummaries(today)` and answer its results as JSON.

`src/proxy.ts` lets `/api/cron/` through before it reads the session, because the request has none. Without this, the schedule would receive a redirect to `/login`.

With `next dev`, the route also accepts `?date=YYYY-MM-DD` to try another day. Any production build, previews included, ignores it.

`src/lib/summaries.ts`, server-only:

```ts
type SummaryOutcome = "sent" | "already-sent" | "no-birthdays" | "no-recipient"
  | "not-configured" | "failed" | "not-logged";
type SummaryResult = { type: SummaryType; periodStart: string; outcome: SummaryOutcome };
sendDueSummaries(today: string): Promise<SummaryResult[]>
```

For each due summary, in this order:

1. If it was already sent, stop with `already-sent`.
2. Load the birthdays of the period. With none, stop with `no-birthdays`.
3. Without a recipient, stop with `no-recipient`. Without an API key, stop with `not-configured`.
4. Build the email and send it.
5. Write one row in `email_log`, `sent` or `failed`, with `period_start` and no client.

- An unexpected error gives `failed` for that summary, and the other one is still processed.
- The answer is 200 when every outcome is `sent`, `already-sent` or `no-birthdays`, or when nothing is due. Any other outcome gives 500, so Vercel shows the run as an error.
- The JSON answer and the server log carry the type, the period and the outcome. They never carry names or emails.

**Idempotency key.** `<type>/<periodStart>/<hash>`, where `hash` is `hashMessage(message)`. Two deliveries at the same time produce the same key, and Resend sends one email. The second row then breaks the unique index (error `23505`), which counts as `already-sent`. Any other failure to write the row after a successful send is `not-logged`.

### Resulting structure

```
vercel.json                                 the daily schedule
.env.example, README.md, README.es.md       + CRON_SECRET
.github/workflows/ci.yml                    + placeholder
supabase/migrations/<timestamp>_email_log_summaries.sql
src/
  proxy.ts                                  lets /api/cron/ through
  app/
    api/cron/daily/route.ts, route.test.ts
    (app)/birthdays/page.tsx                uses buildBirthdayDays
    (app)/clients/[id]/greeting/actions.ts  uses hashMessage
  lib/
    env.ts                                  + CRON_SECRET
    summaries.ts, summaries.test.ts
    domain/
      summary-schedule.ts, birthday-days.ts, monthly-breakdown.ts   each with its .test.ts
      birthday-period.ts, birthday-labels.ts                    changed, with their tests
    email/
      summary-email.ts, summary-email.test.ts
      html.ts, message-hash.ts              moved code
      greeting-email.ts                     imports escapeHtml
    db/
      clients.ts, templates.ts, settings.ts optional client parameter
      email-log.ts                          the same, + hasSentSummary
      database.types.ts                     regenerated
```

## Implementation plan

1. **Migration and types.** Create the migration and run `npm run db:types`. Check: `npm run db:reset` applies it. A `weekly` row without `period_start` is refused, and so is a second `sent` row of the same type and period. A second `failed` row is accepted.
2. **Dates and labels.** Create `summary-schedule.ts`, and add `weeksOfMonth` and `shortWeekTitle`, with tests. The tests cover the table of `dueSummaries`, January 2027 (5 weeks), February 2027 (4 full weeks) and August 2027 (6 weeks, the first one with a single day). Check: `npm test` passes.
3. **Shared birthday list.** Create `birthday-days.ts` with tests, and use it in `birthdays/page.tsx`. Check: the Cumpleaños screen shows the same clients and badges as before in its three views.
4. **Monthly breakdown.** Create `monthly-breakdown.ts` with tests. The tests cover a week with no birthdays, two companies in one week, the order of the clients, and that the weeks add up to the total. Check: `npm test` passes.
5. **Emails.** Move `escapeHtml` and `hashMessage`, and create `summary-email.ts` with tests. The tests cover both subjects, a client without client company, each notice, and a name with `<` and `&`. Check: `npm test` passes, with the tests of spec 09 unchanged.
6. **Data access.** Add the optional client parameter to the four functions, and `hasSentSummary`. Check: `npm run typecheck` passes, and Cumpleaños, Ajustes and the greeting page work as before.
7. **Summaries.** Create `summaries.ts` with tests that use fakes for the data and Resend. The tests cover each outcome, that a failure of one summary does not stop the other, and the idempotency key. Check: `npm test` passes.
8. **Route and secret.** Add `CRON_SECRET` to `env.ts`, `.env.example`, both READMEs and `ci.yml`. Create the route with its tests, and the exception in `proxy.ts`. Check, with `npm run dev` and `curl`: without the header it answers 401. With it, `?date=2026-12-28` sends the weekly summary, and the second call answers `already-sent`.
9. **Schedule.** Create `vercel.json`. Check: `npm run build` passes and the file has no `crons` entry. After the production deployment, the schedule `daily` appears in Vercel, in Observability > Schedules.
10. **Documentation.** Update each document and its `docs/es/` copy, bumping the version and adding a "Changes" line:
    - `docs/product-spec.md`: Stage 4 records what this spec decides, and that it is split in two specs. In §6, the summaries have two more attempts.
    - `docs/business-rules.md`: BR-09 and BR-10, with the content, the trimmed weeks, the extra attempts and the `dueSummaries` table.
    - `docs/emails.md`: E3 and E4 with their content and idempotency key, and the scheduled time with its margin.
    - `docs/database.md`: `period_start` and its index as created, and the read privileges of `service_role`.
    - `docs/architecture.md`: Vercel Schedules replaces Vercel Cron in §1, §2, §4, §5 and §8; §3 folders; the wider use of the service role; the `/api/cron/` exception in the proxy.
    - `docs/roadmap.md`: Stage 4 has `10-summaries` and `11-send-history`; the later planned specs move up by one (`12-holidays`, `13-daily-greeting`, `14-import`). The email format no longer blocks the stage.
    - `CLAUDE.md`: the stack line says Vercel Schedules. This file has no copy.

    Check: the Spanish copies match the English ones, and no planned spec keeps its old number outside the "Changes" lines.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [x] `npm run db:reset` applies the migration with no errors.
- [x] The database refuses a second `sent` row with the same summary type and `period_start`.
- [x] `GET /api/cron/daily` answers 401 without the header, with a wrong secret, and when `CRON_SECRET` is not set. It never redirects to `/login`.
- [x] The app starts without `CRON_SECRET`, and fails naming the variable when it has fewer than 16 characters.
- [x] Every row of the `dueSummaries` table passes as a unit test.
- [x] **(Resend)** With `?date=2026-12-28`, the weekly summary arrives with the birthdays from December 28 to January 3, the same clients and notices that Cumpleaños shows for that week.
- [x] **(Resend)** With `?date=2027-01-01`, the monthly summary arrives with the total of January 2027 and five weeks that add up to it.
- [x] **(Resend)** With `?date=2027-02-01`, two separate emails arrive.
- [x] The weekly summary marks "Enviada" on a birthday whose greeting was already sent, and "Sin plantilla" or "Sin textos" on a greeting that cannot be made.
- [x] The monthly summary lists every client of the month once, with name and birthday, under their week and their internal company.
- [x] Neither summary shows an email, phone, age or birth year of a client.
- [x] Inactive clients appear in neither summary.
- [x] A second call for the same period sends nothing and answers `already-sent`.
- [x] After a failed Monday, a call with Tuesday's or Wednesday's date sends the summary of that same week. With Thursday's date it sends nothing.
- [x] A period with no birthdays sends nothing, writes no row and answers 200.
- [x] Without a recipient or without `RESEND_API_KEY`, the route answers 500 with `no-recipient` or `not-configured`, and writes no row.
- [x] Each attempt that reaches Resend writes one row with its type and `period_start`, `sent` with its `provider_id` or `failed` with its `error`.
- [x] When one of two due summaries fails, the other one is still sent (unit test).
- [x] A production build ignores `?date=`.
- [x] The JSON answer and the server log contain no names or emails.
- [x] **(Resend)** The link of each email opens Cumpleaños on the same week or month when there is a session.
- [ ] **(Production)** The schedule `daily` appears in Vercel as active, at 11:00 America/Mexico_City.
- [ ] **(Production)** Running the schedule by hand from Vercel answers 200, not 401 or a redirect.
- [ ] **(Production)** A summary arrives by itself on a Monday or a day 1, between 11:00 and 11:15 Mexico time.
- [x] The Cumpleaños screen, Ajustes and the manual send work as before.
- [x] Every created or changed module and exported symbol has its TSDoc comment (`database.types.ts` excluded).
- [x] The documents in step 10 and their `docs/es/` copies are updated.

## Decisions

R

- **Yes:** split Stage 4 into the summaries (this spec) and the Historial screen (`11-send-history`). **No:** one spec with a scheduled task, two emails, a migration and a screen.
- **Yes:** Vercel Schedules, although it is in beta. It replaces Cron Jobs, accepts the Mexico time zone, and on Hobby its margin is 15 minutes instead of one hour. **No:** Cron Jobs, which Vercel calls legacy.
- **Yes:** the client company and the template warnings in the weekly summary, so a missing template is fixed before the birthday. **No:** the client's email and phone, which the greeting email already has.
- **Yes:** the monthly summary by week, internal company and client name, so the whole month can be planned from one email. **No:** only the counts, which was the first version of this spec.
- **Yes:** the birthday next to each name in the monthly summary. *(my decision)*
- **No:** the client company and the notices in the monthly summary. They arrive every Monday, and the notices would be out of date by the end of the month. *(my decision)*
- **Yes:** weeks trimmed to the month, so they add up to the total. **No:** full weeks, which would count days of another month.
- **Yes:** two more attempts, on the next two days. **No:** trying during the whole period, when the summary is no longer useful. **No:** a single attempt, because Vercel does not retry.
- **Yes:** birthdays already greeted appear with "Enviada". **No:** hiding them, because the summary would not match the screen.
- **Yes:** only automatic sending. **No:** a button in the app, because Cumpleaños already shows the same information.
- **Yes:** "Envío fallido" also appears in the weekly summary, as in the Cumpleaños list. *(my decision)*
- **Yes:** one daily schedule that decides what to send, as the architecture says. **No:** one schedule per summary, which could not make the extra attempts and would leave Stage 6 with a third one. *(my decision)*
- **Yes:** 11:00 Mexico time for every automatic email, the daily greeting of Stage 6 included. Changed on 2026-12-30, after the approval, at the user's request. **No:** 8:00, the first version of this spec.
- **Yes:** `CRON_SECRET` is optional, so a missing value stops only the summaries and not the whole app. The failed runs are visible in Vercel. *(my decision)*
- **Yes:** the task reads with the service role, because it has no user session. It gets only `select` on the four tables. **No:** a technical user with a password. *(my decision)*
- **Yes:** the four existing queries accept a client. **No:** copies of them for the task, which could start to differ. *(my decision)*
- **Yes:** a missing recipient or API key answers 500, so the run appears as an error. No row is written, because nothing reached Resend, as in spec 09. *(my decision)*
- **Yes:** `?date=` only with `next dev`, to check any day without waiting for it. *(my decision)*

## Risks

| Risk | Mitigation |
|---|---|
| Vercel changes Schedules while it is in beta | The route is a plain `GET` with a secret. Going back to Cron Jobs changes only `vercel.json`, with `0 17 * * *` in UTC |
| The route is behind Vercel's Deployment Protection, whose effect on schedules is not documented | An acceptance criterion runs the schedule by hand in production |
| `CRON_SECRET` is changed in Vercel without a new deployment, so the old value is still in use | Both READMEs say that it needs a new deployment |
| The three attempts fail and nobody notices | The failed rows stay in `email_log`, and Vercel shows the runs as errors; `11-send-history` will show them in the app |
| The email was sent but the row was not written, so it is sent again the next day | Accepted: a repeated summary does no harm; the outcome `not-logged` answers 500 |
| No birthdays on Monday, and a client of that week is added on Monday or Tuesday, so the summary arrives late | Accepted: it is correct information, and it arrives once |
| The first deployment falls on a Tuesday, a Wednesday, or day 2 or 3 | Accepted: the summary of that period is sent the next time the task runs within its days |
| More than 1000 clients share the birth months of a period | The query throws instead of leaving clients out; the run appears as an error |
| The link asks for a session and then opens the current week | Accepted: login always goes to the home page (spec 01) |

## What is **not** in this spec

- The Historial screen.
- Holidays, business days or the daily greeting.
- A button to send or repeat a summary.
- Setting the day, the time or the recipient of each summary.
- Images or contact data in the summaries.
- Alerts when a summary fails.

Each one of those, if it lands, goes in its own spec.
