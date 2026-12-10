# SPEC 01 — Project foundation and authentication

> **Status:** Implemented
> **Depends on:** —
> **Date:** 2026-12-09 (updated 2026-12-10; implemented 2026-12-10)
> **Objective:** Set up the Next.js + Supabase project, deployed on Vercel, where internal users sign in with email and password and every route except `/login` is protected.

**Changes 2026-12-10 (during implementation, still `Approved`):** four points updated to match what was built. Each is explained in [Decisions](#decisions):

1. The Supabase config file is `supabase/config.jsonc`, not `config.toml`.
2. `npm run typecheck` runs `next typegen && tsc --noEmit`.
3. `signIn` returns its own `LoginState` instead of `ActionResult`.
4. The TSDoc criterion excludes the vendored shadcn/ui files in `src/components/ui/`.

## Why this spec exists

It is Stage 0 of the [roadmap](../docs/roadmap.md) and milestone **M1: Internal access**. Every later spec builds on the structure, commands, environment handling and session check defined here. [CLAUDE.md](../CLAUDE.md) says the project commands are defined in this spec. [architecture.md §3](../docs/architecture.md#3-proposed-folder-structure) says the folder structure is confirmed here.

## Scope

**In:**

- A Next.js project (latest stable version, App Router, TypeScript strict, `src/` folder, `@/` alias) using npm.
- Tooling: ESLint (Next.js config), Prettier, Vitest and the npm scripts listed in [Commands](#commands).
- Environment variables validated with Zod in `src/lib/env.ts`, and `.env.example`.
- Local Supabase through the Supabase CLI (devDependency) and Docker. Public sign-up is disabled, and `supabase/seed.sql` holds one fake test user.
- A server-side Supabase client and a `requireUser()` session check.
- A request interceptor (Next.js middleware/proxy) that refreshes the Supabase session. It redirects unauthenticated requests to `/login`, and redirects authenticated requests for `/login` to `/`.
- A `/login` page with email + password, built with shadcn/ui (`button`, `input`, `label`, `card`).
- The protected `(app)` layout, with a side menu (no links yet), the signed-in user's email and a "Cerrar sesión" button.
- A protected home page `/` that is a placeholder until Stage 1.
- A GitHub Actions CI workflow that runs format check, lint, typecheck, tests and build on every pull request and every push to `main`.
- Deployment on Vercel (Hobby plan):
  - Preview deployments use the Supabase **test** project.
  - Production uses the Supabase **production** project.
  - Sign-up is disabled in both projects.
- Updates to the global documents (and their `docs/es/` copies) that this spec confirms or changes.

**Out of scope (for future specs):**

- Password recovery ("olvidé mi contraseña") and password change. An administrator resets passwords from the Supabase dashboard.
- Creating users from the app. Users are created by an administrator in the Supabase dashboard.
- Roles and permissions (out of the MVP).
- Any application table, migration or RLS policy (Stage 1 onward).
- Generated Supabase types (`supabase gen types`), added with the first table.
- The service role key and its client (added by the first spec that needs it, Stage 3/4/6).
- Mexico date utilities (`src/lib/domain/`), added by the first spec that needs them.
- `CRON_SECRET`, Resend and `vercel.json` cron (Stages 3, 4 and 6).
- Redirecting back to the requested route after login (`?next=`).
- Other shadcn/ui components (table, dialog, sonner, sheet…), added when a screen uses them.
- Choosing between the Vercel Hobby and Pro plans (reviewed before Stage 6).

## Data model

This spec introduces **no application tables and no migrations**. Users live in Supabase Auth (`auth.users`).

Environment variables (`src/lib/env.ts`, validated with Zod at startup):

```ts
// Public, safe in the browser bundle
NEXT_PUBLIC_SUPABASE_URL      // url
NEXT_PUBLIC_SUPABASE_ANON_KEY // non-empty string
```

Login form input (`src/app/(auth)/login/schema.ts`):

```ts
const loginSchema = z.object({
  email: z.string().trim().email(),   // message: "Escribe un correo válido."
  password: z.string().min(1),        // message: "Escribe tu contraseña."
});
type LoginInput = z.infer<typeof loginSchema>;
```

Server Action result shape (`src/lib/action-result.ts`, from [coding-guidelines.md §3](../docs/coding-guidelines.md#3-nextjs-app-router)):

```ts
type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };
```

Login form state (`src/app/(auth)/login/actions.ts`), returned by `signIn` instead of `ActionResult` because the form needs one error per field:

```ts
type LoginState = {
  email: string;                                          // typed email, kept after an error
  fieldErrors?: Partial<Record<keyof LoginInput, string>>; // Zod message per field
  error?: string;                                          // e.g. "Correo o contraseña incorrectos."
};
```

Local test user (in `supabase/seed.sql`, fake data): `admin@example.com` / `password123`.

### Commands

| Script | Runs |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Serves the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen && tsc --noEmit` |
| `npm run format` | Prettier, write |
| `npm run format:check` | Prettier, check only |
| `npm test` | Vitest, single run |
| `npm run test:watch` | Vitest, watch mode |
| `npm run db:start` | `supabase start` (local Supabase on Docker) |
| `npm run db:stop` | `supabase stop` |
| `npm run db:reset` | `supabase db reset` (re-applies migrations and seed) |

### Resulting structure

```
.github/workflows/ci.yml
src/
  app/
    (auth)/login/          page.tsx, login-form.tsx, actions.ts, schema.ts, schema.test.ts
    (app)/                 layout.tsx, page.tsx, actions.ts (sign out)
    layout.tsx, globals.css, error.tsx, not-found.tsx
  components/ui/           shadcn/ui: button, input, label, card
  lib/
    db/supabase-server.ts  server Supabase client (cookies)
    db/supabase-middleware.ts  session refresh for the interceptor
    auth.ts                getUser() / requireUser()
    action-result.ts       ActionResult type
    env.ts                 Zod-validated environment
    utils.ts               shadcn cn() helper
  middleware.ts            (or proxy.ts, whichever name the installed Next.js version uses)
supabase/
  config.jsonc             enable_signup = false
  migrations/              empty (.gitkeep)
  seed.sql                 fake test user
.env.example
```

## Implementation plan

1. **Scaffold Next.js.** Run `create-next-app@latest` with TypeScript, App Router, `src/`, Tailwind CSS, ESLint and the `@/` alias, using npm. Remove the boilerplate content and set `<html lang="es-MX">` and the page title "InnovaBirthday". Check: `npm run dev` shows a blank page, and `npm run build` passes.
2. **Formatting and type-check scripts.** Add Prettier with `.prettierrc` and `.prettierignore`, plus the `format`, `format:check` and `typecheck` scripts. Format the whole tree once. Check: `npm run format:check`, `npm run lint` and `npm run typecheck` pass.
3. **Vitest.** Add Vitest with `vitest.config.ts` (node environment, `@/` alias, `src/**/*.test.ts`), plus the `test` and `test:watch` scripts. Add `src/app/(auth)/login/schema.ts` with `loginSchema` and `schema.test.ts`. The tests cover a valid input, an invalid email, an empty password and email trimming. Check: `npm test` passes.
4. **Environment.** Add `zod` and `server-only`. Create `src/lib/env.ts`, which validates the variables in [Data model](#data-model) and is the only reader of `process.env`. Create `.env.example`, and make sure `.gitignore` ignores `.env*.local`. Check: `npm run build` fails with a clear message when a variable is missing.
5. **Local Supabase.** Add the `supabase` CLI as a devDependency. Run `supabase init` and set `enable_signup = false` in `supabase/config.jsonc`. Add `supabase/migrations/.gitkeep`, and a `seed.sql` that creates the fake user `admin@example.com` / `password123` in `auth.users` and `auth.identities`. Add the `db:start`, `db:stop` and `db:reset` scripts. Check: after `npm run db:start`, Supabase Studio shows the user, and a sign-up call through the API is rejected.
6. **Supabase server client and session check.** Add `@supabase/ssr` and `@supabase/supabase-js`. Create `src/lib/db/supabase-server.ts` (the cookie-based server client, `server-only`) and `src/lib/auth.ts`. In `auth.ts`, `getUser()` returns the user or `null`, and `requireUser()` redirects to `/login` when there is no user. Create `src/lib/action-result.ts`. Check: typecheck and build pass.
7. **Request interceptor.** Create `src/lib/db/supabase-middleware.ts` (refreshes the session cookies and returns the user) and the root interceptor file. It does three things:
   - It redirects every unauthenticated request to `/login`.
   - It redirects an authenticated request for `/login` to `/`.
   - It skips static assets.

   Check: with no session, opening `/` lands on `/login`.
8. **shadcn/ui.** Run `shadcn init` and add `button`, `input`, `label` and `card`. Check: build passes.
9. **Login page.** Create `src/app/(auth)/login/page.tsx`, `login-form.tsx` (a small client component) and `actions.ts` (the `signIn` Server Action, which validates on the server and returns a `LoginState`).
   - The page shows a card titled "Iniciar sesión", with the fields "Correo electrónico" and "Contraseña" and the button "Entrar".
   - Zod errors are shown next to each field. Wrong credentials show "Correo o contraseña incorrectos.".
   - While submitting, the button is disabled with a spinner, and the typed email is kept when an error comes back.
   - On success, the user is redirected to `/`.

   Check: signing in with the seed user reaches `/`, and wrong credentials show the message.
10. **Protected layout and home.** Create `src/app/(app)/layout.tsx`. It calls `requireUser()` and shows two things:
    - a side menu with the "InnovaBirthday" name, which becomes a collapsible top bar on mobile;
    - the user's email and a "Cerrar sesión" button.

    Create `src/app/(app)/actions.ts` with the `signOut` action, which signs out and redirects to `/login`. Create `src/app/(app)/page.tsx` with the placeholder text "Bienvenido a InnovaBirthday. Las secciones aparecerán aquí conforme se construyan.". Add `src/app/error.tsx` (a friendly Spanish message, with details logged) and `src/app/not-found.tsx`. Check: signing in, seeing the email and signing out works end to end.
11. **CI.** Create `.github/workflows/ci.yml`. It runs on pull requests and on pushes to `main`, with Node 24: `npm ci`, `format:check`, `lint`, `typecheck`, `test` and `build`. The build uses placeholder public Supabase variables. Check: the workflow passes on the branch's pull request.
12. **Documentation.** Update each document below and its Spanish copy in `docs/es/`, bumping the version and adding a "Changes" line:
    - `docs/architecture.md`: §3 confirmed. Add the `auth.ts`, `action-result.ts` and interceptor files, and say that `lib/domain`, `lib/email` and `lib/images` are created by their stages. Note that the service role client arrives with its first use.
    - `docs/ui-ux.md` §2: home before Stage 1 is the `/` placeholder.
    - `docs/roadmap.md`: Stage 0 spec status.

    In `CLAUDE.md`, replace the Commands section with the table from this spec. In `README.md` and `README.es.md`, add local setup:
    - `.env.local` from `.env.example`;
    - `npm run db:start`;
    - the test user;
    - how an administrator creates a user in the Supabase dashboard.
13. **Deployment.** This step is manual configuration in Vercel and Supabase:
    - Disable sign-up in the Supabase test and production projects (Authentication → Sign In / Providers).
    - Import the GitHub repository in Vercel.
    - Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`: test project values for Preview, production project values for Production.
    - Create one user in each project from the Supabase dashboard.
    - Set the Site URL in Supabase Auth to the Vercel production URL.

    Check: the preview deployment of the pull request allows sign-in with the test user.

## Acceptance criteria

- [x] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass locally.
- [x] The CI workflow runs on the pull request and all of its checks pass. *(PR #1 and the push to `main`: both green.)*
- [x] `npm run build` fails with a message naming the variable when `NEXT_PUBLIC_SUPABASE_URL` is missing.
- [x] With local Supabase running and no session, opening `/` redirects to `/login`.
- [x] With no session, opening any other path (e.g. `/clients`) redirects to `/login`.
- [x] Signing in with `admin@example.com` / `password123` locally lands on `/` and shows that email in the layout.
- [x] Signing in with a wrong password shows "Correo o contraseña incorrectos." and keeps the typed email.
- [x] Submitting an invalid email shows "Escribe un correo válido." next to the field without calling Supabase.
- [x] With a session, opening `/login` redirects to `/`.
- [x] "Cerrar sesión" ends the session; opening `/` afterwards redirects to `/login`.
- [x] A sign-up request to local Supabase Auth (`POST /auth/v1/signup`) is rejected.
- [x] Sign-up is disabled in the Supabase test and production projects. *(Confirmed by the team, 2026-12-10; `disable_signup = true` also read from the linked project's auth settings.)*
- [x] `SUPABASE_SERVICE_ROLE_KEY` does not appear anywhere in `src/` and no `.env*.local` file is committed.
- [x] The interface text on `/login` and `/` is Spanish; `<html lang="es-MX">`.
- [x] Every created module in `src/` has a TSDoc header and every exported function, component, action and schema has a TSDoc comment. Vendored shadcn/ui files in `src/components/ui/` are excluded.
- [x] The Vercel preview deployment of the pull request allows sign-in with a test-project user. *(Accepted by the team, 2026-12-10: no preview existed because Vercel was connected after PR #1 was merged; sign-in with a test user was confirmed on the production deployment instead. The preview itself is first exercised by the next pull request.)*
- [x] After merging to `main`, the production deployment allows sign-in with a production user and redirects `/` to `/login` without a session (M1). *(Redirects checked on the production URL; sign-in confirmed by the team, 2026-12-10.)*
- [x] `docs/architecture.md`, `docs/ui-ux.md`, `docs/roadmap.md`, their `docs/es/` copies, `CLAUDE.md` and both READMEs are updated.

## Decisions

- **Yes:** login and logout only. That is the minimum for M1. **No:** password recovery or change; an administrator resets passwords in the Supabase dashboard, which avoids redirect URLs and email templates now.
- **Yes:** users created by an administrator in the Supabase dashboard; a fake user in `seed.sql` for local work. **No:** a user-creation script; it would need the service role key and more code for a rare task.
- **Yes:** home `/` as a protected placeholder inside the `(app)` layout. Stage 1 only adds menu links. **No:** a bare page without a layout, which would only move work to Stage 1.
- **Yes:** always redirect to `/` after login. **No:** `?next=` for now; there is only one protected page.
- **No:** Mexico date utilities in this spec (YAGNI). Vitest is proven with real tests on `loginSchema` instead of an empty smoke test.
- **Yes:** npm. It is already installed and Vercel needs no extra configuration. **No:** pnpm.
- **Yes:** local Supabase through the CLI and Docker, as stated in [process.md §6](../docs/process.md#6-environments-and-database). **No:** developing directly against the remote test project, which shares data and breaks the environment table.
- **Yes:** GitHub Actions CI. It enforces "nothing is merged with failing tests or a broken build" ([process.md §5](../docs/process.md#5-git-and-deployment)). **No:** relying only on the Vercel build, which does not run tests or lint.
- **Yes:** Vercel Hobby for now. **No:** deciding Pro now; the plan matters for cron timing and commercial terms, which are reviewed before Stage 6.
- **No:** migrations or tables in this spec. There is no application data yet; `supabase/migrations/` stays empty.
- **No:** service role client or `SUPABASE_SERVICE_ROLE_KEY` yet (YAGNI). It is added by the first spec that needs it.
- **Yes:** only the shadcn/ui components the login needs (`button`, `input`, `label`, `card`). Others arrive with their screens.
- **Yes:** the latest stable Next.js. Recent versions renamed `middleware.ts` to `proxy.ts`; the implementation uses whichever name the installed version requires. The docs keep calling it "middleware".
- **Yes:** `supabase/config.jsonc`, the format the installed Supabase CLI (3.x) generates. **No:** forcing the older `config.toml`. The setting (`enable_signup`) is the same. *(Added 2026-12-10.)*
- **Yes:** `typecheck` runs `next typegen` before `tsc --noEmit`. **No:** plain `tsc --noEmit`, which fails on a fresh clone and in CI because the route types (`LayoutProps`) are generated into `.next/`. *(Added 2026-12-10.)*
- **Yes:** `signIn` returns a `LoginState` (typed email, one message per field, general error), validated on the server as [ui-ux.md §3](../docs/ui-ux.md#3-common-patterns) requires. **No:** `ActionResult`, whose single `error` string cannot show errors next to each field. Other actions keep using `ActionResult`. *(Added 2026-12-10.)*
- **Yes:** shadcn/ui files in `src/components/ui/` are treated as vendored code without TSDoc headers, because [coding-guidelines.md §3](../docs/coding-guidelines.md#3-nextjs-app-router) says they are not edited except for styling. **No:** adding headers to generated files. *(Added 2026-12-10.)*
- **Yes:** sign-in through a Server Action using the server Supabase client. **No:** a browser Supabase client, which nothing needs yet.

## Risks

| Risk | Mitigation |
|---|---|
| Sign-up left enabled in a remote Supabase project lets anyone create an account | Disabling it is a step-13 task and an acceptance criterion in both projects |
| Placeholder public variables in CI hide a misconfigured deployment | Preview and production sign-in are separate acceptance criteria |
| Next.js renames or changes the interceptor API between versions | Use the installed version's documented API; record the actual file name in `docs/architecture.md` |
| Writing the seed user directly into `auth.users` breaks with a Supabase CLI upgrade | Seed only affects local work; if it breaks, create the user in local Studio and update `seed.sql` |
| Vercel Hobby terms are for non-commercial use | Accepted for Stage 0; the plan decision is due before Stage 6 |

## What is **not** in this spec

- Password recovery or change.
- User management from the app, roles or permissions.
- Any table, migration, RLS policy or generated types.
- Service role key, Resend, cron and Mexico date utilities.
- Redirect to the requested route after login.

Each one of those, if it lands, goes in its own spec.
