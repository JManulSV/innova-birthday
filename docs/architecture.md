**English** · [Español](es/architecture.md)

# InnovaBirthday: Architecture (v0.16)

Derived from [product-spec.md](product-spec.md) v0.14. If anything here contradicts the product spec, the product spec wins. Before v0.5 this was the technical plan (`plan-tecnico.md` v0.4); the data model now lives in [database.md](database.md), and the domain rules in [business-rules.md](business-rules.md).

**Changes v0.16:** [spec 12](../specs/12-holidays.md) adds the Feriados screen to §3 (its pages, actions, schema, form, table and cards, row menu, load button and year links), the notice shared by Cumpleaños and Feriados, the holiday data access, and the pure functions for business days, coverage, official holidays and the planned range. §7 records the Stage 6 holiday decisions as built, and §8 updates the holiday risk.

**Changes v0.15:** [spec 11](../specs/11-send-history.md) adds the Historial screen to §3 (its page, loading state, filters, table and phone cards), the history query, the pure functions for the cause of a failure and the row labels, `escapeLike` in its own file, and the optional status of the shared list controls. §7 gives the Stage 4 decisions as built.

**Changes v0.14:** [spec 10](../specs/10-summaries.md) builds the daily scheduled task with Vercel Schedules, which replaces Vercel Cron (§1, §2, §4, §5, §8), at 11:00 Mexico time instead of 8:00. §3 adds its route, the summaries and their emails. §4 adds the wider use of the service role and the `/api/cron/` exception in the proxy.

**Changes v0.13:** [spec 09](../specs/09-manual-send.md) adds the send from the greeting page to §3 (the Ajustes page, the send log and settings data access, the email builder and the Resend wrapper), the service role client for the send log only, the three new environment variables, and the Resend constraint verified in §6. §7 gives the Stage 3 decisions as built.

**Changes v0.12:** [spec 08](../specs/08-birthdays-screen.md) adds the Cumpleaños screen to §3: its page, its three components, its period and birthday functions and its two data queries. §7 says Stage 3 is split: spec 08 is the screen and spec 09 the sending.

**Changes v0.11:** [spec 07](../specs/07-greeting-images.md) decides the images: `next/og` draws the texts and `sharp` writes the final JPG (§1, §2, §7). §3 adds the greeting files, the Textos page and the greeting page. §4 adds the rule that client names never go to a font service.

**Changes v0.10:** §3 adds the template files from [spec 06](../specs/06-templates.md): the `(app)/templates/` routes (list, new, edit, form, row menu, actions and schema), the background route `templates/backgrounds/[path]`, `lib/db/templates.ts`, `lib/db/template-backgrounds.ts`, the pure background and audience functions in `lib/domain/`, the two migrations, and the proxy exception that lets the background route answer 401. §4 adds the rules for files in Storage.

**Changes v0.9:** §3 adds the client files from [spec 04](../specs/04-clients.md): the `(app)/clients/` routes (list, new, edit, form, row menu, actions and schema), `lib/db/clients.ts`, the pure date functions in `lib/domain/` and the BR-12 refusal message (`company-deactivation.ts`), and the clients migration.

**Changes v0.8:** §3 adds the client companies files from [spec 03](../specs/03-client-companies.md): the `(app)/client-companies/` routes, the list controls shared by every list (moved to `components/`), `lib/db/client-companies.ts`, the `textarea` component, and the second migration.

**Changes v0.7:** §3 adds the internal companies files from [spec 02](../specs/02-internal-companies.md): the `(app)/internal-companies/` routes, `lib/list-params.ts`, `lib/db/internal-companies.ts`, the generated `lib/db/database.types.ts`, and the first migration.

**Changes v0.6:** §3 confirmed by [spec 01](../specs/01-base-and-auth.md): actual Stage 0 files, the interceptor file name (`proxy.ts`), the Supabase config file name (`config.jsonc`), and which folders arrive with later stages.

**Changes v0.5:** split into architecture and database; system diagram and folder structure added; new risk about Vercel Hobby cron timing.

## 1. Stack and services
| Layer | Choice | Note |
|---|---|---|
| Frontend and API | Next.js (App Router, TypeScript) on Vercel | Server Actions and Route Handlers |
| Database and auth | Supabase (PostgreSQL + Auth + Storage) | RLS on every table |
| Images | `next/og` (Satori + Resvg) for the texts; `sharp` for the final JPG | Decided in [spec 07](../specs/07-greeting-images.md) |
| Email | Resend (free plan) | See constraint in §6 |
| Scheduled jobs | Vercel Schedules (beta) | A single daily schedule that dispatches the jobs. Vercel calls Cron Jobs a legacy feature ([spec 10](../specs/10-summaries.md)) |
| Import | `xlsx` (SheetJS) | Confirmed in Stage 5 |
| UI | Tailwind CSS + shadcn/ui | Simple screens ([ui-ux.md](ui-ux.md)) |
| Validation | Zod | Forms, import, environment variables |
| Tests | Vitest | Pure business logic |

## 2. System overview
```mermaid
flowchart LR
  U[Internal user] -->|browser| N[Next.js on Vercel]
  C[Vercel Schedules 11:00 Mexico] -->|CRON_SECRET| D["/api/cron/daily"]
  D --> N
  N -->|anon key + user session| S[(Supabase: Postgres, Auth, Storage)]
  N -->|service role, server only| S
  N -->|texts via next/og, JPG via sharp| I[Image generation]
  N -->|SDK| R[Resend]
  R -->|email| E[Recipient]
  E -->|forwards| K[Client]
```

## 3. Proposed folder structure
Confirmed by [spec 01](../specs/01-base-and-auth.md) (Stage 0), [spec 02](../specs/02-internal-companies.md) (internal companies), [spec 03](../specs/03-client-companies.md) (client companies), [spec 04](../specs/04-clients.md) (clients) and [spec 06](../specs/06-templates.md) (templates). Folders marked *(Stage N)* do not exist yet; the first spec that needs them creates them.
```
vercel.json               the daily schedule (spec 10)
.github/workflows/ci.yml  CI: format check, lint, typecheck, tests, build
src/
  proxy.ts                request interceptor ("middleware"; Next.js 16 calls it proxy):
                          refreshes the session, redirects to /login without one; lets /api/cron/ through (spec 10)
  app/                    routes (App Router)
    (auth)/login/         login page, form, signIn action, login schema
    (app)/                protected layout (side menu, sign out) and pages
                              page.tsx redirects to /birthdays (spec 08)
    (app)/birthdays/          Cumpleaños page, loading state and _components/: period-nav, birthday-filter, birthday-list (spec 08), with the send badges (spec 09)
    (app)/internal-companies/  list, new and edit pages, Server Actions, form and row menu (spec 02)
    (app)/client-companies/    list, new and edit pages, Server Actions, form and row menu (spec 03)
    (app)/clients/            list, new and edit pages, Server Actions, schema, form and row menu (spec 04)
                              [id]/greeting/ is the greeting page, with its Envío section and the sendGreeting action (spec 09); [id]/greeting/image/ serves the JPG (spec 07)
    (app)/templates/          list, new and edit pages, Server Actions, schema, form, row menu and
                              replace dialog (spec 06); backgrounds/[path]/ serves the private files
                              [id]/texts/ is the Textos page with its preview; [id]/preview/ serves the preview (spec 07)
    (app)/history/           Historial page, loading state and _components/: history-filters, history-table (the table and the phone cards) (spec 11)
    (app)/holidays/         Feriados page, loading state, Server Actions, schema and _components/: holiday-form, holiday-table (the table and the phone cards), holiday-row-actions, load-official-button, year-nav; new/ and [date]/edit/ pages (spec 12)
    (app)/_components/      shared components of the protected pages: missing-holidays-notice, shown on Cumpleaños and Feriados (spec 12)
    (app)/settings/          Ajustes page, Server Action, form and schema: the recipient email (spec 09)
    api/cron/daily/       daily scheduled task, authorized with CRON_SECRET (spec 10)
    error.tsx, not-found.tsx
  components/
    ui/                   shadcn/ui components (vendored, edited only for styling)
    search-box.tsx, status-filter.tsx, pagination-links.tsx
                          list controls shared by every list, with a basePath prop (spec 03)
  lib/
    auth.ts               getUser() / requireUser() session checks
    action-result.ts      ActionResult type for Server Actions
    list-params.ts        list URL parameters (?q, ?status, ?page), page math and parseCompanyParam, with tests (specs 02 and 08); parseSendResult and parseEmailType for Historial (spec 11)
    birthday-params.ts    Cumpleaños URL parameters and links, with tests (spec 08)
    env.ts                environment variables validated with Zod (only reader of process.env)
    utils.ts              cn() class-name helper for shadcn/ui
    db/
      supabase-server.ts      server client (cookies, anon key, server-only)
      supabase-middleware.ts  session refresh used by proxy.ts
                          supabase-admin.ts       service role client, server-only, used to write email_log (spec 09) and by the scheduled task (spec 10)
      internal-companies.ts  data access for internal companies, server-only (spec 02)
      client-companies.ts    data access for client companies, server-only (spec 03)
      clients.ts             data access for clients, server-only (spec 04); listBirthdayClients (spec 08)
      templates.ts           data access for templates, server-only (spec 06); listAllActiveTemplates (spec 08)
      template-backgrounds.ts  upload, download and removal of background files, server-only (spec 06)
      settings.ts            the single settings row: notify email, server-only (spec 09)
      escape-like.ts          escapeLike, for the search of every list (spec 11)
      email-log.ts           send history (reads with the session, inserts with the service role), server-only (spec 09); hasSentSummary (spec 10); listEmailHistory (spec 11)
      holidays.ts            data access for holidays, server-only (spec 12)
      database.types.ts      generated by npm run db:types; do not edit
    greetings.ts          greeting of a client: template choice, texts and image, server-only (spec 07); the year is a parameter (spec 08)
    summaries.ts          sends the summaries due on a date and logs them, server-only (spec 10)
    domain/               pure business logic, no I/O, with Vitest tests (spec 04: birth dates, Mexico time, BR-12 message)
                          (dates, business days, coverage, template selection)
                          (spec 06: background file checks, audience labels)
                          (spec 07: text settings, greeting text and fit rule, preview request, texts draft)
                          (spec 08: birth periods, birthdays in a period, labels; templateWarning in template-selection)
                          (spec 09: greeting sends summary, birthdayToGreet, Mexico date and time format)
                          (spec 10: summary schedule, weeks of a month, shared birthday list, monthly breakdown)
                          (spec 11: send-error cause, history rows and their subjects)
                          (spec 12: business days and coverage, official holidays and missing year, holiday range plan)
    email/                greeting-email.ts (E1 subject, text and HTML) and resend.ts, the Resend wrapper, server-only (spec 09); summary-email.ts (E3 and E4), html.ts and message-hash.ts, shared by every email (spec 10)
    images/               greeting images (spec 07): fonts.ts (reads and measures the fonts), greeting-image.tsx (layout, texts with next/og, JPG with sharp), fonts/ (four .ttf files and their licenses)
supabase/
  config.jsonc            local Supabase config (the CLI's format; sign-up disabled)
  migrations/             versioned SQL (internal_companies from spec 02, client_companies from spec 03, clients from spec 04, templates and company deletion with templates from spec 06, template config from spec 07)
                          email_log and settings from spec 09 (20261224120000_email_log_settings.sql); period_start from spec 10 (20261229120000_email_log_summaries.sql)
                          holidays from spec 12 (20261230120000_holidays.sql)
  seed.sql                fake data only (local test user, 30 internal and 30 client companies, 40 clients)
```

## 4. Cross-cutting rules
- **Time zone:** America/Mexico_City (fixed UTC-6, no daylight saving time). The schedule in `vercel.json` has its own time zone, so its hour is Mexico time. Business dates are `YYYY-MM-DD` strings in Mexico time, to avoid offset errors.
- **Send time:** fixed at 11:00, defined in `vercel.json`; not configurable from the settings screen in the MVP.
- **Domain logic:** business days, coverage, February 29 and template selection follow [business-rules.md](business-rules.md) and live in `src/lib/domain/` with unit tests.
- **Security:** environment variables validated at startup; service role key only in server files (spec 09: the send log is written only by the server, through supabase-admin.ts; spec 10: the scheduled task has no user session, so it also reads with this key, passing the client to the same queries the screens use); no public sign-up in Supabase Auth; middleware protects every route except `/login` and `/templates/backgrounds/`, which answers 401 itself (spec 06), and `/api/cron/`, which has no session and checks `CRON_SECRET` (spec 10); RLS on every table ([database.md](database.md#row-level-security)).
- **Files in Storage (spec 06):** the private bucket `template-backgrounds` holds the backgrounds. Object names are new UUIDs with no extension, saved in `background_path`, with the content type saved on the object. An object is never overwritten, so a new background is a new object and its URL can be cached. Uploads come first, then the row is written; if the row fails, the new object is removed. Removals come after the row: when a background changes, a template is deleted, or a company is deleted, the row is written first and the old object is removed last. If a removal fails, the error is logged and the user still sees success, because the leftover file is unreachable from the app. The only way to read a background is `GET /templates/backgrounds/[path]`, which checks the session.
- **Client names and font services (spec 07):** the fonts are the four .ttf files of the repository, read from disk. A client's name is never sent to a font service: `layoutGreeting` checks every character before drawing, so `next/og` never asks for a missing glyph.
- **Tests:** Vitest unit tests on dates, business days, coverage, template selection and, in its stage, import validation.

## 5. Automation: one daily schedule that dispatches
A single Vercel schedule, `0 11 * * *` in America/Mexico_City, calls `GET /api/cron/daily` (protected with `CRON_SECRET`). The route decides what to run from today's date in Mexico:

| Condition | Job |
|---|---|
| Today is day 1, 2 or 3, and it was not sent yet | Monthly summary ([BR-09](business-rules.md#br-09-monthly-summary)) |
| Today is Monday, Tuesday or Wednesday, and it was not sent yet | Weekly summary ([BR-10](business-rules.md#br-10-weekly-summary)) |
| Today is a business day | Daily greeting ([BR-03](business-rules.md#br-03-daily-coverage)), in Stage 6 |

When several conditions match (e.g. Monday the 1st), every matching email is sent. Vercel does not retry a failed run, so the extra days are the retries of the summaries. The route answers 500 when a summary needs attention, and Vercel shows that run as an error. The task runs only in production; with `npm run dev`, `?date=` tries any day.

### Daily greeting flow
```
today = date in Mexico
if not isBusinessDay(today): stop
covered = coveredDates(today)                      -- BR-03
birthdays = active clients whose birthday falls on a covered date (BR-05, BR-11)
pending = birthdays without a successful send for (client_id, target_date)   -- BR-04, BR-07
generate each image, send ONE email with all of them, log one row per client  -- BR-08
```
- Idempotency: the unique index on `(client_id, target_date)` and the prior check prevent duplicates if Vercel retries or a manual send already happened.
- If a whole day fails, there is no automatic recovery in the MVP: it stays in the history and is sent manually (to be confirmed in Stage 6).

## 6. Known constraint: Resend without a custom domain
With Resend's test sender (`onboarding@resend.dev`) you can only send to the email address the account was registered with. Spec 09 uses this for the MVP: the account is created with the recipient's address, and the default recipient is `sol.qfg@innovacorp.mx`. Other addresses are refused by Resend and logged as `failed`, so the greeting page shows the failure. Verified in spec 09 with the account's own address (accepted, then delivered). Sending to any other address needs a verified domain, which is post-MVP. Check the free plan limits in Resend's current documentation.

## 7. Preliminary decisions per stage (confirmed in each spec)
- **Stage 2 (decided in spec 07):** `next/og` draws the texts on a transparent 1700 × 1100 image; `sharp` puts them over the background and writes the final JPG (quality 90, 4:4:4), so CMYK backgrounds become normal colors. The fonts are four static .ttf files; `opentype.js` measures them, because `next/og` does not support variable fonts. The greeting is made on demand and never stored.
- **Stage 3 (decided and built in spec 09):** spec 08 is the screen, with no email. Spec 09 sends from the greeting page with the Resend SDK (pinned at 6.51.2), image attached as a Buffer. The Envío section reads the last send of the birthday from `email_log` (`summarizeSends`), and a repeated send needs the user's confirmation. The idempotency key is Resend's, built from the client, the target date, the number of successful sends and a hash of the message ([emails.md](emails.md#e1-manual-greeting)). The recipient is the single row of `settings`.
- **Stage 4 (summaries decided and built in spec 10):** the summary emails are a simple HTML table with a text version and a link to Cumpleaños ([emails.md](emails.md#e3-weekly-summary)). The weekly one uses the same list as the screen. The send history (spec 11) is a read-only screen over `email_log`, with no change to the schema. The cause of each failure is a Spanish text chosen from the error's name and message; the original error never reaches the page.
- **Stage 5:** column mapping, row-by-row validation with Zod, preview before confirming.
- **Stage 6:** one email per run with all images attached; verify Resend's total attachment size limit and decide what to do on a day with many birthdays. Holiday screen with add and remove. Built in spec 12: official holidays are the mandatory rest days of the law, loaded once per year with a button, and a notice shows when a year is missing.
- Vercel's Hobby plan limits how often a schedule runs, and its terms are for non-commercial use: check whether the company needs the Pro plan.

## 8. Risks
| Risk | Mitigation |
|---|---|
| Resend without a domain only sends to the account owner | Create the account with the recipient's email; custom domain later |
| Satori does not reproduce a Canva design exactly | Templates as PNG background plus text; validate a real one at the start of Stage 2 |
| The Vercel schedule is delayed or fails one day | Idempotency, two more attempts for the summaries, visible history and manual send as backup |
| Vercel changes Schedules while it is in beta | The route is a plain `GET` with a secret; going back to Cron Jobs changes only `vercel.json` (`0 17 * * *` in UTC) |
| On the Hobby plan the run starts within 15 minutes of its time (11:00–11:15 Mexico) | Acceptable; tell the recipient; Pro plan if exact time matters |
| A day with many greetings exceeds the attachment size | Verify the limit; split into more than one email if needed |
| Wrongly loaded holidays cause late or extra sends | Editable calendar; official holidays loaded each year with a button, and a notice when a year is missing ([spec 12](../specs/12-holidays.md)); the law is reviewed every year |
| Personal client data | RLS, server-only keys, no public sign-up |
