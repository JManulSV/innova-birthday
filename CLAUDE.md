# InnovaBirthday

Internal system that centralizes clients and birthdays, generates greeting images and emails them to an internal recipient who forwards them. Stack: Next.js (App Router, TypeScript) + Supabase + Resend + Vercel Schedules.

## Spec-driven workflow
- **No code without an `Approved` spec in `specs/`.** Specs are written with `/spec` and implemented with `/spec-impl` (skills in `.claude/skills/`). If a request needs code without an approved spec, propose writing the spec first.
- **Before any `/spec` or `/spec-impl`, read `docs/implementation-guidelines.md` and apply every item.** If a guideline conflicts with an Approved spec, stop and ask.
- **While implementing, follow `docs/coding-guidelines.md`** and report every step with its step report format (created / changed / why / how to check).
- Full process: `docs/process.md`.

## Documentation map (English canonical; Spanish copies in `docs/es/` with the same file names)
- `docs/product-spec.md`: scope, stages, decisions, open questions (wins over everything else)
- `docs/roadmap.md`: build order, stage → specs, status
- `docs/architecture.md`: stack, folder structure, cross-cutting rules, cron, risks
- `docs/database.md`: schema, indexes, RLS, migrations
- `docs/business-rules.md`: domain rules `BR-xx` with examples (test cases)
- `docs/emails.md`: every email the system sends
- `docs/ui-ux.md`: UI principles, navigation, patterns
- `docs/coding-guidelines.md`: how code is written, documented (TSDoc) and explained per step
- `docs/glossary.md`: Spanish ↔ English ↔ code terms

## Language rule
English is canonical. Any change to an English document also updates its Spanish copy in `docs/es/` in the same change. Spec translations go in `specs/es/NN-slug.md`. Interface text is Spanish; code, comments and commit messages are English.

## Key conventions
- Business dates as `YYYY-MM-DD` strings in America/Mexico_City; never rely on the server time zone.
- Supabase service role key only in server code; RLS on every table.
- Schema changes only through migrations in `supabase/migrations/`.
- Domain logic in pure modules with Vitest tests.

## Commands
Defined by spec 01 (Stage 0).

| Script | Runs |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Serves the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen && tsc --noEmit` (route types first, so it works on a fresh clone) |
| `npm run format` | Prettier, write |
| `npm run format:check` | Prettier, check only (Markdown is not formatted) |
| `npm test` | Vitest, single run |
| `npm run test:watch` | Vitest, watch mode |
| `npm run db:start` | `supabase start` (local Supabase on Docker) |
| `npm run db:stop` | `supabase stop` |
| `npm run db:reset` | `supabase db reset` (re-applies migrations and seed) |
| `npm run db:types` | `supabase gen types typescript --local > src/lib/db/database.types.ts` (run after changing a migration) |
