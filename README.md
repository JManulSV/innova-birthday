**English** · [Español](README.es.md)

# InnovaBirthday

Internal system to manage client birthdays, generate the greeting image and email it to the designated recipient.

## Documentation
| Document | Content |
|---|---|
| [docs/product-spec.md](docs/product-spec.md) | Scope, stages, decisions and open questions |
| [docs/roadmap.md](docs/roadmap.md) | Build order, specs per stage, milestones |
| [docs/architecture.md](docs/architecture.md) | Stack, structure, cross-cutting rules, automation, risks |
| [docs/database.md](docs/database.md) | Data model, indexes, RLS, migrations |
| [docs/business-rules.md](docs/business-rules.md) | Business rules with examples |
| [docs/emails.md](docs/emails.md) | Catalog of emails |
| [docs/ui-ux.md](docs/ui-ux.md) | Interface principles, navigation and patterns |
| [docs/glossary.md](docs/glossary.md) | Spanish ↔ English ↔ code glossary |
| [docs/coding-guidelines.md](docs/coding-guidelines.md) | Coding standards, TSDoc comments and step report format |
| [docs/process.md](docs/process.md) | Development process (spec-driven, git, environments) |
| [docs/implementation-guidelines.md](docs/implementation-guidelines.md) | Checklist the AI applies on every spec and implementation |
| `specs/` | One spec per feature (`/spec`, `/spec-impl`); Spanish copies in `specs/es/` |

## Local setup
Requirements: Node.js 24, npm and Docker.

1. Install dependencies: `npm install`.
2. Start local Supabase: `npm run db:start`. The first run downloads the Docker images; it prints the local URLs and keys.
3. Create `.env.local` from `.env.example` (`cp .env.example .env.local`). Set `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the `ANON_KEY` printed by `npm run db:start` (also shown by `npx supabase status`), and `SUPABASE_SERVICE_ROLE_KEY` to the `SERVICE_ROLE_KEY` from `npx supabase status`. `APP_URL` is `http://localhost:3000`. The app does not start without these three. `RESEND_API_KEY` is optional: without it the greeting emails are not sent yet. `CRON_SECRET` is optional too: see [Scheduled summaries](#scheduled-summaries).
4. Run the app: `npm run dev`, then open http://localhost:3000.
5. Sign in with the local test user: `admin@example.com` / `password123` (fake, created by `supabase/seed.sql`).

To open the app from another device on your network (not `localhost`), set `DEV_ORIGIN` in `.env.local` to the address of this machine, for example `DEV_ORIGIN=192.168.1.20`, and restart `npm run dev`. It only affects development.

After you add or change a migration in `supabase/migrations/`, run `npm run db:types` to regenerate the typed Supabase client (`src/lib/db/database.types.ts`).

Local Supabase Studio is at http://127.0.0.1:54323. `npm run db:reset` rebuilds the local database and the test user; `npm run db:stop` stops it. All scripts are listed in [CLAUDE.md](CLAUDE.md#commands).

### Scheduled summaries
A daily task (`GET /api/cron/daily`) sends the weekly and monthly summaries ([spec 10](specs/10-summaries.md)). `CRON_SECRET` authorizes it: a random string of at least 16 characters, for example from `openssl rand -hex 32`. Without it the app works, but the task answers 401 to everyone.

- **Locally:** set it in `.env.local`, restart `npm run dev` and call the task with any date. It sends real emails when `RESEND_API_KEY` is set. `?date=` only works with `npm run dev`.
  ```bash
  curl -i -H "Authorization: Bearer <CRON_SECRET>" "http://localhost:3000/api/cron/daily?date=2026-12-28"
  ```
- **In Vercel:** add it to the project's environment variables before deploying. After adding or changing it, make a new deployment: the running one keeps the old value.

### Creating a user (test and production)
Public sign-up is disabled, and the app has no user management. An administrator creates each user in the Supabase dashboard of the project (test or production): **Authentication → Users → Add user → Create new user**, with the person's email and a password, and **Auto Confirm User** checked. Passwords are also reset there.

## Status
Stage 0 (foundation and access) done: [spec 01](specs/01-base-and-auth.md) is implemented and live (M1). Stage 1 (catalogs and clients) is in progress: [spec 02](specs/02-internal-companies.md) (internal companies) is implemented. Next: client companies (spec 03).
