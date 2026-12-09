**English** · [Español](es/architecture.md)

# InnovaBirthday: Architecture (v0.5)

Derived from [product-spec.md](product-spec.md) v0.7. If anything here contradicts the product spec, the product spec wins. Before v0.5 this was the technical plan (`plan-tecnico.md` v0.4); the data model now lives in [database.md](database.md), and the domain rules in [business-rules.md](business-rules.md).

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
Confirmed in the Stage 0 spec.
```
src/
  app/                    routes (App Router); (auth)/login, (app)/... protected
    api/cron/daily/       cron dispatcher
  components/             UI components (shadcn/ui in components/ui)
  lib/
    domain/               pure business logic, no I/O, with Vitest tests
                          (dates, business days, coverage, template selection)
    db/                   Supabase clients (browser, server, service role)
    email/                Resend wrapper and email builders
    images/               greeting image generation
    env.ts                environment variables validated with Zod
supabase/
  migrations/             versioned SQL
  seed.sql                fake data only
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
