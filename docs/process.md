**English** · [Español](es/process.md)

# InnovaBirthday: Development process (v0.4)

How an idea becomes code in this project.

**Changes v0.4:** adds [coding-guidelines.md](coding-guidelines.md) to the document map.

**Changes v0.3:** Spanish copies of the documents move to `docs/es/` (same file names), matching `specs/es/`.

**Changes v0.2:** English with a Spanish copy; the per-stage spec/plan/tasks documents are replaced by one spec per feature in `specs/`, written with `/spec` and implemented with `/spec-impl` (skills from `Klerith/fernando-skills`).

## 1. Documents and who owns what
Each topic has one source document; the others link to it instead of repeating it.

| Document | Owns | Changes when |
|---|---|---|
| [product-spec.md](product-spec.md) | Scope, stages, global decisions, open questions | Scope changes |
| [roadmap.md](roadmap.md) | Build order, stage → specs, status, milestones | A spec changes status |
| [architecture.md](architecture.md) | Stack, structure, cross-cutting rules, cron, risks | Technical decisions |
| [database.md](database.md) | Target schema, indexes, RLS, migrations | A spec changes the schema |
| [business-rules.md](business-rules.md) | Domain rules `BR-xx` with examples | A rule is added or changed |
| [emails.md](emails.md) | Every email: trigger, content, idempotency | A spec defines or changes an email |
| [ui-ux.md](ui-ux.md) | UI principles, navigation, patterns | A spec adds a screen or pattern |
| [glossary.md](glossary.md) | Spanish ↔ English ↔ code terms | A new term appears |
| [coding-guidelines.md](coding-guidelines.md) | Code style, Next.js rules, TSDoc comments, step report format | The team changes a coding rule |
| [implementation-guidelines.md](implementation-guidelines.md) | Checklist the AI applies on every `/spec` and `/spec-impl` | The team adds a rule |
| `specs/NN-slug.md` | One feature: scope, data, steps, acceptance criteria, decisions | While Draft; after Approved only through an explicit change |

When two documents contradict each other: product spec > architecture, database, business rules, emails, ui-ux > specs > code. The code never decides scope.

## 2. Workflow per feature
1. **Pick** the next spec in [roadmap.md](roadmap.md) and answer its blocking open questions.
2. **Write** the spec with `/spec <one-sentence description>`. The skill asks questions in blocks, then saves `specs/NN-slug.md` with status `Draft`.
3. **Review** the spec. Change the status to `In review` while others read it.
4. **Approve:** a person (never the AI) changes the status to `Approved`.
5. **Translate:** write the Spanish copy in `specs/es/NN-slug.md`.
6. **Implement** with `/spec-impl NN`: it checks the spec is `Approved`, creates the branch `spec-NN-slug` and implements the plan one step at a time, pausing for diff review.
7. **Verify** every acceptance criterion, first in the preview deployment and then in production.
8. **Close:** status `Implemented`; update roadmap, global docs and their Spanish copies.

If an ambiguity or a needed change appears during implementation, stop: the change goes into the spec (and global docs) first, then into the code.

Workflow configuration in `specs/.spec-config.yml` (created by the first `/spec`): `AutoCreateBranch: true`, `AutoCommitSteps: false`.

## 3. Languages
- **English is canonical.** If the English and Spanish versions differ, English wins.
- Spanish copies live in an `es/` folder with the same file name: `docs/name.md` → `docs/es/name.md`, `specs/NN-slug.md` → `specs/es/NN-slug.md`. Each file has a language link on its first line. Exception: `README.es.md` stays at the repository root.
- Spec copies are written once the spec is `Approved`, and updated if the spec changes. Keeping them in `specs/es/` also means the skills never see two files with the same number.
- English and Spanish are updated in the same change; a change to an English document without its Spanish copy is incomplete.
- The Spanish copy carries the same version and says which version it translates.
- Exceptions without a Spanish copy: `CLAUDE.md`, [implementation-guidelines.md](implementation-guidelines.md) (instructions for the AI) and [glossary.md](glossary.md) (already bilingual).
- **Interface:** Spanish. **Code identifiers, commit messages and PRs:** English.

## 4. Versions
- Every global document has a version in its title (`v0.7`). A content change bumps the minor version and adds a **Changes vX** line at the top.
- Wording fixes do not bump the version.
- Specs are not versioned: their status and git history track them.

## 5. Git and deployment
- `main` is always deployable; Vercel deploys production from `main`.
- One branch per spec: `spec-NN-slug` (created by `/spec-impl`). Documentation-only changes use `docs/<topic>`.
- Commit messages: `type(scope): description` (`feat`, `fix`, `docs`, `test`, `refactor`, `chore`), or `spec-NN-step-MM` if `AutoCommitSteps` is enabled.
- Each branch is merged through a pull request with its Vercel preview; the PR names the spec (`SPEC 03`).
- Nothing is merged with failing tests or a broken build.

## 6. Environments and database
| Environment | Use | Database |
|---|---|---|
| Local | Development | Local Supabase (CLI) |
| Preview | Review of each PR | Supabase test project |
| Production | Real use | Supabase production project |

- The schema changes only through versioned migrations in `supabase/migrations/`.
- Test data in `supabase/seed.sql`, never real client data.
- Secrets only in environment variables (Vercel and `.env.local`, which is not committed); `.env.example` lists the required variables.

## 7. Conventions
- **Dates:** `YYYY-MM-DD` strings in Mexico time across all business logic ([architecture.md](architecture.md#4-cross-cutting-rules)).
- **Domain logic** in pure modules (`src/lib/domain/`) with Vitest tests; the examples in [business-rules.md](business-rules.md) become test cases.
- **Rule IDs:** `BR-xx` for business rules; specs cite them.
