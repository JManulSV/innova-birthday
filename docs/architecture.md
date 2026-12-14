**English** · [Español](es/architecture.md)

# InnovaBirthday: Architecture (v0.9)

Derived from [product-spec.md](product-spec.md) v0.7. If anything here contradicts the product spec, the product spec wins. Before v0.5 this was the technical plan (`plan-tecnico.md` v0.4); the data model now lives in [database.md](database.md), and the domain rules in [business-rules.md](business-rules.md).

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
| Images | `next/og` (Satori + Resvg) | Candidate; confirmed in Stage 2 |
| Email | Resend (free plan) | See constraint in §6 |
| Scheduled jobs | Vercel Cron | A single daily cron that dispatches the jobs |
| Import | `xlsx` (SheetJS) | Confirmed in Stage 5 |
| UI | Tailwind CSS + shadcn/ui | Simple screens ([ui-ux.md](ui-ux.md)) |
| Validation | Zod | Forms, import, environment variables |
| Tests | Vitest | Pure business logic |

## 2. System overview
```mermaid
flowchart LR
  U[Internal user] -->|browser| N[Next.js on Vercel]
  C[Vercel Cron 14:00 UTC] -->|CRON_SECRET| D["/api/cron/daily"]
  D --> N
  N -->|anon key + user session| S[(Supabase: Postgres, Auth, Storage)]
  N -->|service role, server only| S
  N -->|PNG via next/og| I[Image generation]
  N -->|SDK| R[Resend]
  R -->|email| E[Recipient]
  E -->|forwards| K[Client]
```

## 3. Proposed folder structure
Confirmed by [spec 01](../specs/01-base-and-auth.md) (Stage 0), [spec 02](../specs/02-internal-companies.md) (internal companies), [spec 03](../specs/03-client-companies.md) (client companies) and [spec 04](../specs/04-clients.md) (clients). Folders marked *(Stage N)* do not exist yet; the first spec that needs them creates them.
```
.github/workflows/ci.yml  CI: format check, lint, typecheck, tests, build
src/
  proxy.ts                request interceptor ("middleware"; Next.js 16 calls it proxy):
                          refreshes the session, redirects to /login without one
  app/                    routes (App Router)
    (auth)/login/         login page, form, signIn action, login schema
    (app)/                protected layout (side menu, sign out) and pages
    (app)/internal-companies/  list, new and edit pages, Server Actions, form and row menu (spec 02)
    (app)/client-companies/    list, new and edit pages, Server Actions, form and row menu (spec 03)
    (app)/clients/            list, new and edit pages, Server Actions, schema, form and row menu (spec 04)
    api/cron/daily/       cron dispatcher (Stage 6)
    error.tsx, not-found.tsx
  components/
    ui/                   shadcn/ui components (vendored, edited only for styling)
    search-box.tsx, status-filter.tsx, pagination-links.tsx
                          list controls shared by every list, with a basePath prop (spec 03)
  lib/
    auth.ts               getUser() / requireUser() session checks
    action-result.ts      ActionResult type for Server Actions
    list-params.ts        list URL parameters (?q, ?status, ?page) and page math, with tests (spec 02)
    env.ts                environment variables validated with Zod (only reader of process.env)
    utils.ts              cn() class-name helper for shadcn/ui
    db/
      supabase-server.ts      server client (cookies, anon key, server-only)
      supabase-middleware.ts  session refresh used by proxy.ts
                              (service role client: added with its first use, Stage 3/4/6)
      internal-companies.ts  data access for internal companies, server-only (spec 02)
      client-companies.ts    data access for client companies, server-only (spec 03)
      clients.ts             data access for clients, server-only (spec 04)
      database.types.ts      generated by npm run db:types; do not edit
    domain/               pure business logic, no I/O, with Vitest tests (spec 04: birth dates, Mexico time, BR-12 message)
                          (dates, business days, coverage, template selection)
    email/                Resend wrapper and email builders (Stage 3)
    images/               greeting image generation (Stage 2)
supabase/
  config.jsonc            local Supabase config (the CLI's format; sign-up disabled)
  migrations/             versioned SQL (internal_companies from spec 02, client_companies from spec 03, clients from spec 04)
  seed.sql                fake data only (local test user, 30 internal and 30 client companies, 40 clients)
```

## 4. Cross-cutting rules
- **Time zone:** America/Mexico_City (fixed UTC-6, no daylight saving time). Vercel crons run in UTC: 8:00 Mexico = 14:00 UTC. Business dates are `YYYY-MM-DD` strings in Mexico time, to avoid offset errors.
- **Send time:** fixed at 8:00, defined in `vercel.json`; not configurable from the settings screen in the MVP.
- **Domain logic:** business days, coverage, February 29 and template selection follow [business-rules.md](business-rules.md) and live in `src/lib/domain/` with unit tests.
- **Security:** environment variables validated at startup; service role key only in server files; no public sign-up in Supabase Auth; middleware protects every route except `/login`; RLS on every table ([database.md](database.md#row-level-security)).
- **Tests:** Vitest unit tests on dates, business days, coverage, template selection and, in its stage, import validation.

## 5. Automation: one daily cron that dispatches
A single cron `0 14 * * *` calls `/api/cron/daily` (protected with `CRON_SECRET`). The route decides what to run from today's date in Mexico:

| Condition | Job |
|---|---|
| Today is day 1 | Monthly summary ([BR-09](business-rules.md#br-09-monthly-summary)) |
| Today is Monday | Weekly summary ([BR-10](business-rules.md#br-10-weekly-summary)) |
| Today is a business day | Daily greeting ([BR-03](business-rules.md#br-03-daily-coverage)) |

When several conditions match (e.g. Monday the 1st), every matching email is sent. One cron avoids depending on how many crons each Vercel plan allows.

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
With Resend's test sender (`onboarding@resend.dev`) you can only send to the email address the account was registered with. It works for the MVP if the account is created with the recipient's email. Verify this behavior and the free plan limits in the current documentation before Stage 3.

## 7. Preliminary decisions per stage (confirmed in each spec)
- **Stage 2:** `next/og` generates the PNG on demand (background from Storage + name on top); fonts loaded as .ttf files; Satori supports a subset of CSS, enough for background plus text. Validate one real template at the start of the stage.
- **Stage 3:** send with the Resend SDK, image attached; the "already sent" warning queries `email_log` by `(client_id, target_date)`.
- **Stage 4:** summary emails as a simple HTML table with a link to the system.
- **Stage 5:** column mapping, row-by-row validation with Zod, preview before confirming.
- **Stage 6:** one email per run with all images attached; verify Resend's total attachment size limit and decide what to do on a day with many birthdays. Holiday screen with add and remove, preloaded with the year's official Mexican holidays.
- Vercel's Hobby plan limits cron frequency and its terms are for non-commercial use: check whether the company needs the Pro plan.

## 8. Risks
| Risk | Mitigation |
|---|---|
| Resend without a domain only sends to the account owner | Create the account with the recipient's email; custom domain later |
| Satori does not reproduce a Canva design exactly | Templates as PNG background plus text; validate a real one at the start of Stage 2 |
| Vercel cron delayed or failing one day | Idempotency, visible history and manual send as backup |
| On the Hobby plan the cron can fire at any minute within the hour (8:00–8:59 Mexico) | Acceptable for greetings; document it to the recipient; verify current Vercel docs; Pro plan if exact time matters |
| A day with many greetings exceeds the attachment size | Verify the limit; split into more than one email if needed |
| Wrongly loaded holidays cause late or extra sends | Editable calendar, preloaded and reviewed every year |
| Personal client data | RLS, server-only keys, no public sign-up |
