# InnovaBirthday: Implementation guidelines (for the AI)

Read this file before every `/spec` and every `/spec-impl` run, and apply every item. If a guideline conflicts with an `Approved` spec, stop and ask; do not choose on your own.

The team extends this file: add items under the matching section (in English or Spanish). Each item is one short, checkable rule.

## 1. Before writing a spec (`/spec`)
- Read [product-spec.md](product-spec.md) for the stage, and [roadmap.md](roadmap.md) for the planned spec name and its dependencies.
- Read the global documents the feature touches: [database.md](database.md), [business-rules.md](business-rules.md), [emails.md](emails.md), [ui-ux.md](ui-ux.md), [architecture.md](architecture.md).
- Check the stage's open questions in `product-spec.md` §7 and ask about the blocking ones in Phase 2.
- Cite business rules by ID (`BR-xx`) instead of restating them.
- If the spec changes the schema, a rule, an email or a UI pattern, its implementation plan must include a step to update that global document and its Spanish copy in `docs/es/`.
- Write the spec in English. Use English status values (`Draft`, `In review`, `Approved`, `Implemented`, `Obsolete`).

<!-- Add your items here -->

## 2. Before implementing (`/spec-impl`)
- The spec is `Approved` and its Spanish copy exists in `specs/es/`.
- The working tree is clean.

<!-- Add your items here -->

## 3. During each step
- Follow [coding-guidelines.md](coding-guidelines.md): simple code, Next.js rules, naming, errors and TSDoc comments.
- Business dates are `YYYY-MM-DD` strings in America/Mexico_City; never use the server's time zone or `new Date()` for "today" without converting.
- The Supabase service role key is used only in server code.
- Every new table has RLS enabled with its policies in the same migration.
- Schema changes only through a new migration in `supabase/migrations/`.
- Validate input with Zod (forms, route handlers, environment variables).
- Interface text in Spanish; code identifiers, comments and commit messages in English.
- Domain logic in `src/lib/domain/`, pure and with Vitest tests.

<!-- Add your items here -->

## 4. Definition of done for a step
- Build, lint and type check pass.
- Tests pass, with new tests for any domain logic touched.
- The change is runnable and was checked manually where it has UI.
- Every new or changed module has its TSDoc comments ([coding-guidelines.md §7](coding-guidelines.md#7-documentation-comments-tsdoc)).
- Report the step with the step report format ([coding-guidelines.md §1](coding-guidelines.md#1-step-report)): what each created file does, what changed and why, briefly. Then wait for review before the next step.

<!-- Add your items here -->

## 5. After finishing a spec
- Every acceptance criterion is checked; report which ones were verified and how.
- Status changed to `Implemented` (with the person's confirmation).
- Global documents and their Spanish copies in `docs/es/` are updated; `roadmap.md` shows the new status.

<!-- Add your items here -->

## 6. Never
- Change an `Approved` spec silently; propose the change and wait.
- Commit or push without being asked (unless `AutoCommitSteps: true`).
- Put real client data in seeds, tests or examples.
- Add a dependency that is not in the spec without asking.

<!-- Add your items here -->
