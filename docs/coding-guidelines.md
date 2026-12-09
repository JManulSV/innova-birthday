**English** · [Español](es/coding-guidelines.md)

# InnovaBirthday: Coding guidelines (v0.1)

How code is written and explained in this project. It applies to every `/spec-impl` step. Stack and folder structure come from [architecture.md](architecture.md); this document says how to write the code inside it.

**Golden rule:** the simplest code that a new developer can read top to bottom and understand. When in doubt, choose the clearer option over the clever or the "future-proof" one.

## 1. Step report
After each implementation step, explain it briefly in the conversation's language, using this format:

```markdown
### Step N: <step title from the spec>

**Created**
- `src/lib/domain/business-days.ts`: decides whether a date is a business day (BR-01).

**Changed**
- `src/app/(app)/layout.tsx`: adds the side menu link to "Clientes".

**Why:** one or two sentences linking the change to the spec (step, AC or BR).

**How to check:** `npm test -- business-days`, or open `/clients` and create one.
```

- One line per file. Say what it does, not how.
- List deleted files under **Deleted** when there are any.
- No code dumps in the report; the diff shows the code.
- Mention any decision you had to make that the spec did not cover, and ask before going further.

## 2. Simplicity rules
- **YAGNI:** build only what the current spec needs. No "just in case" parameters, options or layers.
- **Rule of three:** duplicate once; extract a shared function only when the third copy appears.
- **Small and flat:** functions do one thing; prefer early returns over nested `if`s. As a guide: functions under ~40 lines, files under ~200 lines.
- **Plain names over comments:** `getBirthdaysForDates(dates)` needs no explanation; `process(d)` does.
- **No speculative abstractions:** no repository pattern, dependency injection containers, generic base classes, event buses or custom frameworks.
- **No extra libraries** unless the spec lists them. No global state library: server data comes from Server Components; local UI state uses `useState`.
- **No premature optimization:** no `useMemo` or `useCallback` without a measured reason.
- **No barrel files** (`index.ts` re-exports). Import from the real file.

## 3. Next.js (App Router)
| Topic | Rule |
|---|---|
| Components | Server Components by default. Add `'use client'` only for interactivity (state, events, browser APIs), and keep client components small and at the leaves of the tree |
| Reading data | In Server Components, through functions in `src/lib/db/` (no queries inside components) |
| Writing data | Server Actions in an `actions.ts` file next to the route that uses them |
| Server Actions | They are public endpoints: always check the session, validate input with Zod, return a typed result and call `revalidatePath` when data changes |
| Route Handlers | Only for external callers: the cron (`/api/cron/daily`) and image generation |
| Middleware | Only refreshes the Supabase session and redirects to `/login`. Authorization is checked again in data functions and actions |
| Server-only code | Modules with secrets or the service role import `server-only` so they can never reach the browser |
| Environment | Read variables only through `src/lib/env.ts` (validated with Zod); never `process.env` elsewhere |
| Route states | Use `loading.tsx`, `error.tsx` and `not-found.tsx` instead of hand-made state in each page |
| Route-only components | Colocate them in a private folder: `src/app/(app)/clients/_components/` |
| Shared components | `src/components/` (shadcn/ui in `src/components/ui/`, not edited except for styling) |
| Routes | English paths (`/clients`, `/birthdays`, `/settings`); the menu labels are Spanish |

### Server Action shape
```ts
'use server';

/**
 * Creates a client from the "Nuevo cliente" form.
 *
 * @param input - Raw form values.
 * @returns The new client id, or a user-facing error in Spanish.
 */
export async function createClient(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Revisa los campos marcados.' };

  const id = await insertClient(parsed.data, user.id);
  revalidatePath('/clients');
  return { ok: true, data: { id } };
}
```

## 4. TypeScript
- `strict` mode on. No `any`; use `unknown` and narrow it.
- Derive types from their source: `z.infer<typeof schema>` for forms, generated Supabase types (`supabase gen types`) for tables. Do not write those types by hand.
- `type` for object shapes; string unions instead of `enum` (`type Gender = 'female' | 'male' | 'unspecified'`).
- Named exports, except where Next.js requires a default export (`page.tsx`, `layout.tsx`, etc.).
- Explicit return types on exported functions.

## 5. Naming
| Kind | Style | Example |
|---|---|---|
| Files and folders | kebab-case | `business-days.ts`, `client-form.tsx` |
| React components | PascalCase | `ClientForm` |
| Functions and variables | camelCase; functions start with a verb | `getCoveredDates`, `sendDailyGreeting` |
| Booleans | `is`/`has`/`can` prefix | `isBusinessDay`, `hasTemplate` |
| Constants | UPPER_SNAKE_CASE only for fixed values | `MEXICO_TIME_ZONE` |
| Zod schemas | camelCase + `Schema` | `clientSchema` |
| Database | snake_case, as in [database.md](database.md) | `internal_company_id` |

Use the English terms from [glossary.md](glossary.md) for domain names.

## 6. Errors
- **Expected failures** (validation, "no template", duplicate send) are returned as values: `{ ok: false, error }`. They are part of the normal flow.
- **Unexpected failures** (database down, bug) are thrown; `error.tsx` shows a friendly message and the server logs the detail.
- Messages shown to the user are in Spanish and without technical detail. Log messages are in English and include context (ids, dates), never personal data beyond the client id.
- Never swallow an error silently with an empty `catch`.

## 7. Documentation comments (TSDoc)
Comments are in English and follow [TSDoc](https://tsdoc.org/) (`/** ... */`), so editors show them on hover.

**Required on:**
- Every module: a short header comment saying what the file is for.
- Every exported function, component, Server Action, Route Handler, type and Zod schema.

**Tags:**
| Tag | When |
|---|---|
| `@param name - description` | Each parameter whose meaning is not obvious from its name and type |
| `@returns` | What comes back, including the failure shape |
| `@throws` | Only when the function throws on purpose |
| `@example` | Domain functions with non-obvious results |
| `@see` | The business rule or spec it implements (`@see BR-03`) |

**Example:**
```ts
/**
 * Business-day and coverage logic for the daily greeting.
 * Pure functions: no I/O, dates as YYYY-MM-DD strings in Mexico time.
 */

/**
 * Returns the dates covered by the daily run of `today`: today plus every
 * following non-business day, up to the next business day.
 *
 * @param today - Run date (YYYY-MM-DD, Mexico time).
 * @param holidays - Holiday dates from the calendar.
 * @returns Covered dates in order, or an empty list if `today` is not a business day.
 * @example
 * getCoveredDates('2026-12-11', []) // ['2026-12-11', '2026-12-12', '2026-12-13']
 * @see BR-03
 */
export function getCoveredDates(today: string, holidays: ReadonlySet<string>): string[] {
  // ...
}
```

**Inline comments** explain *why*, never *what*. Write one only when the reason is not visible in the code (a business rule, a workaround, a limit of a library). Commented-out code is deleted, not kept.

## 8. Tests
- Vitest for everything in `src/lib/domain/`, written in the same step as the code.
- Test files next to the code: `business-days.ts` → `business-days.test.ts`.
- Test names describe behavior: `it('covers Saturday and Sunday on Friday')`.
- The example tables in [business-rules.md](business-rules.md) are the minimum test cases; use `it.each` with them.
- No real client data in tests or fixtures.

## 9. Formatting and checks
- Prettier for formatting and ESLint with the Next.js config; both run before considering a step done (configured in the Stage 0 spec).
- Imports ordered: external packages, then `@/` aliases, then relative paths.
- Use the `@/` alias for `src/`; relative imports only inside the same folder.
