# SPEC 02 — Internal companies

> **Status:** Implemented
> **Depends on:** SPEC 01
> **Date:** 2026-12-10
> **Objective:** Let signed-in users list, search, create, edit, deactivate and reactivate internal companies, stored in Supabase with RLS.

## Why this spec exists

It opens Stage 1 ([roadmap](../docs/roadmap.md)) with the simplest catalog: the internal companies (our own companies, see [glossary.md](../docs/glossary.md)). It is also the first spec with an application table, so it introduces the first migration, generated Supabase types, fake seed data and the list and form patterns ([ui-ux.md §3](../docs/ui-ux.md#3-common-patterns)) that later screens follow.

## Scope

**In:**

- One migration that creates `internal_companies` as in [database.md](../docs/database.md), plus:
  - a case-insensitive unique name, counting inactive rows;
  - a length check on `name`;
  - RLS enabled, with `select`, `insert`, `update` and `delete` policies for `authenticated` and nothing for `anon`.
- Generated Supabase types (`npm run db:types`) in `src/lib/db/database.types.ts`.
- Fake internal companies in `supabase/seed.sql`, enough to show pagination.
- The **Empresas internas** section at `/internal-companies`, with a list, a "new" page and an "edit" page (field: name).
- On the list:
  - search by name (contains, case-insensitive) in the URL (`?q=`);
  - status filter **Activas / Inactivas / Todas** in the URL (`?status=`), default **Activas**;
  - server-side pagination, 25 per page, with **Anterior / Siguiente** and "Página N de M" (`?page=`);
  - sorted by name;
  - row actions menu: **Editar**, and **Desactivar** (active rows) or **Reactivar** (inactive rows);
  - a table on desktop and stacked cards on phones;
  - empty state, "no results" state and a loading skeleton.
- Deactivation as a soft delete ([BR-13](../docs/business-rules.md#br-13-soft-delete)) with a confirmation dialog that names the company; reactivation without a dialog.
- An "Empresas internas" link in the side menu (desktop and mobile).
- Toasts for success (shadcn/ui `sonner`).
- Updates to the global documents (and their `docs/es/` copies) that this spec changes.

**Out of scope (for future specs):**

- Client companies (`client_companies`): spec `03-client-companies`.
- Physical deletion from the app. The `delete` RLS policy exists, but no screen or action uses it.
- Accent-insensitive search (`unaccent`).
- Templates per internal company (Stage 2).
- Highlighting the active menu link.
- Import from a spreadsheet (Stage 5).

## Data model

### Migration `supabase/migrations/<timestamp>_internal_companies.sql`

```sql
create table internal_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index internal_companies_name_uniq on internal_companies (lower(name));

alter table internal_companies enable row level security;
-- Policies select, insert, update and delete
-- `to authenticated using (true) with check (true)`. No policy for anon.
```

The uniqueness counts inactive companies on purpose: an inactive company is reactivated instead of being created again.

### Form schema

`src/app/(app)/internal-companies/schema.ts`:

```ts
const internalCompanySchema = z.object({
  name: z.string().trim().min(1).max(100),
  // min: "Escribe el nombre."  max: "El nombre no puede pasar de 100 caracteres."
});
type InternalCompanyInput = z.infer<typeof internalCompanySchema>;
```

### Form state

The create and edit actions return a form state, in the same shape as `LoginState` in spec 01, because the form shows the error next to the field and keeps the typed value:

```ts
type InternalCompanyFormState = {
  values: { name: string };          // typed value, kept after an error
  fieldErrors?: { name?: string };   // Zod or duplicate-name message
  error?: string;                    // general error
  ok?: true;                         // saved: the form shows a toast and goes to the list
};
```

A duplicate name (Postgres unique violation `23505`) sets `fieldErrors.name`:

- If the existing company is active: "Ya existe una empresa con ese nombre."
- If it is inactive: "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista."

Deactivate and reactivate return `ActionResult` (`src/lib/action-result.ts`).

### List parameters

`src/lib/list-params.ts` (pure, tested):

```ts
const PAGE_SIZE = 25;
type StatusFilter = 'active' | 'inactive' | 'all';
parseStatusFilter(raw: string | string[] | undefined): StatusFilter  // anything unknown → 'active'
parsePage(raw: string | string[] | undefined): number                // anything not a positive integer → 1
getPageRange(page: number): { from: number; to: number }             // inclusive, 0-based, for .range()
getTotalPages(total: number): number                                 // at least 1
```

A page above the last one shows the last page. Changing the search or the filter goes back to page 1. In the search term, `%` and `_` are escaped, so they match literally.

### Data access

`src/lib/db/internal-companies.ts` (server-only, using the session client from `supabase-server.ts`, typed with `database.types.ts`):

```ts
listInternalCompanies({ q, status, page }): Promise<{ rows: InternalCompany[]; total: number; page: number }>
getInternalCompany(id): Promise<InternalCompany | null>
insertInternalCompany(input): Promise<...>   // returns the new id or the duplicate-name case
updateInternalCompany(id, input): Promise<...>
setInternalCompanyActive(id, active): Promise<void>
```

`InternalCompany` comes from `database.types.ts`, not written by hand.

### Commands

New script, added to the `CLAUDE.md` commands table:

| Script | Runs |
|---|---|
| `npm run db:types` | `supabase gen types typescript --local > src/lib/db/database.types.ts` |

### Seed

`supabase/seed.sql` adds fake data only: 30 internal companies, "Empresa interna 01" to "Empresa interna 30". Two of them ("Empresa interna 29" and "Empresa interna 30") are inactive, so 28 are active.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Menu and page titles | "Empresas internas", "Nueva empresa interna", "Editar empresa interna" |
| List | Button "Agregar"; search placeholder "Buscar por nombre"; button "Buscar"; filters "Activas", "Inactivas", "Todas"; badges "Activa", "Inactiva"; columns "Nombre", "Estado" |
| Row actions | "Editar", "Desactivar", "Reactivar" |
| Pagination | "Anterior", "Siguiente", "Página N de M" |
| Empty state | "No hay empresas internas." + "Agregar empresa interna" |
| No results | "No hay resultados para «q»." |
| Form | Field "Nombre" (required); buttons "Guardar", "Cancelar" |
| Deactivate dialog | Title "¿Desactivar «Name»?"; text "Dejará de aparecer en la lista de activas. Puedes reactivarla después."; buttons "Cancelar", "Desactivar" |
| Toasts | "Empresa guardada.", "Empresa desactivada.", "Empresa reactivada." |

### Resulting structure

```
supabase/
  migrations/<timestamp>_internal_companies.sql
  seed.sql                         + fake internal companies
src/
  app/
    layout.tsx                     + <Toaster />
    (app)/
      layout.tsx                   + "Empresas internas" menu link
      internal-companies/
        page.tsx, loading.tsx, actions.ts, schema.ts, schema.test.ts
        new/page.tsx
        [id]/edit/page.tsx
        _components/
          internal-company-form.tsx
          internal-company-row-actions.tsx
          search-box.tsx           GET form with ?q=
          status-filter.tsx        Activas / Inactivas / Todas links
          pagination-links.tsx     Anterior / Siguiente and "Página N de M"
  components/ui/                   + table, badge, dropdown-menu, alert-dialog, sonner, skeleton
  lib/
    list-params.ts, list-params.test.ts
    db/database.types.ts           generated
    db/internal-companies.ts
```

## Implementation plan

1. **Migration.** Create `supabase/migrations/<timestamp>_internal_companies.sql` with the table, the unique name index, the check, RLS and the four policies ([Data model](#data-model)). Check: `npm run db:reset` applies it. In local Studio the table shows RLS enabled. A REST `select` with only the anon key returns no rows, and inserting "acme" after "ACME" fails.
2. **Seed and generated types.**
   - Add the 30 fake internal companies to `supabase/seed.sql`.
   - Add the `db:types` script and generate `src/lib/db/database.types.ts`.
   - Add that file to `.prettierignore`, and exclude it from the TSDoc rule because it is generated.

   Check: `npm run db:reset` loads 30 internal companies, and `npm run typecheck` passes.
3. **List parameters.** Create `src/lib/list-params.ts` and `list-params.test.ts`. The tests cover:
   - unknown, missing or repeated `status` → `active`;
   - `page` that is `0`, negative, `abc` or `2.5` → `1`;
   - ranges for pages 1 and 2;
   - total pages for 0, 25 and 26 rows.

   Check: `npm test` passes.
4. **Data access.** Create `src/lib/db/internal-companies.ts` with the functions in [Data model](#data-model). They include search with escaped wildcards, the status filter, the page range with exact count and clamping to the last page, and the duplicate-name case (active or inactive). Check: `npm run typecheck` and `npm run build` pass.
5. **Shadcn/ui components and toasts.** Add `table`, `badge`, `dropdown-menu`, `alert-dialog`, `sonner` and `skeleton`, and put `<Toaster />` in the root layout. Check: `npm run build` passes.
6. **List page.** Create `/internal-companies` (`page.tsx`, `loading.tsx`) with `search-box.tsx`, `status-filter.tsx` and `pagination-links.tsx`. They are links and GET forms that keep the other URL parameters, with no client state. Add the table/cards layout, the empty and no-results states, and the "Empresas internas" menu link. Check: with the seed, the list shows page 1 of 2, search and filter work, and the menu link opens it.
7. **Create, edit, deactivate and reactivate.**
   - Create `schema.ts` + `schema.test.ts`. The tests cover trimming, an empty name and a 101-character name.
   - Create `actions.ts` with `createInternalCompany`, `updateInternalCompany`, `deactivateInternalCompany` and `reactivateInternalCompany`. Each action calls `requireUser()`, validates with Zod (and the id with `z.uuid()`) and calls `revalidatePath`.
   - Create the "new" and "edit" pages. Edit shows `notFound()` for an unknown or invalid id.
   - Create `internal-company-form.tsx` and `internal-company-row-actions.tsx` (client components), with the deactivate dialog and the toasts.

   Check: in the browser, create, edit, deactivate and reactivate a company; try a duplicate name in a different case; `npm test` passes.
8. **Documentation.** Update each document below and its Spanish copy in `docs/es/`, bumping the version and adding a "Changes" line:
   - `docs/database.md`:
     - the unique name index and length check on `internal_companies`;
     - its RLS policies, `select`/`insert`/`update`/`delete` for `authenticated`. They are still "read and write"; the app itself never deletes.
   - `docs/ui-ux.md` §3:
     - status filter Activas / Inactivas / Todas, default Activas;
     - pagination with Anterior / Siguiente, 25 per page, page in the URL;
     - search as a GET form in the URL;
     - reactivation without a dialog.
   - `docs/architecture.md` §3: `list-params.ts`, `db/database.types.ts` (generated, from `npm run db:types`) and the `db/<table>.ts` data files.
   - `docs/roadmap.md`:
     - Stage 1 planned specs become `02-internal-companies`, `03-client-companies` and `04-clients`;
     - the planned specs of later stages move up by one number;
     - the status of `02-internal-companies`.

   In `CLAUDE.md`, add `npm run db:types` to the Commands table. In `README.md` and `README.es.md`, say to run `npm run db:types` after changing a migration.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request. **Pending:** local checks pass; the CI check runs when the pull request opens.
- [x] `npm run db:reset` applies the migration and the seed with no errors; `internal_companies` has 30 rows, 28 of them active.
- [x] RLS is enabled on `internal_companies`; a request with only the anon key (no session) reads no rows and cannot insert.
- [x] The database rejects a second internal company whose name differs only in case.
- [x] `src/lib/db/database.types.ts` is generated by `npm run db:types`, and `src/lib/db/internal-companies.ts` uses its row type (no hand-written row type).
- [x] `npm test` covers `list-params.ts` and `internalCompanySchema` with the cases listed in steps 3 and 7.
- [x] The side menu (desktop and mobile) has an "Empresas internas" link that opens `/internal-companies`.
- [x] The list shows only active companies by default, sorted by name; "Inactivas" and "Todas" show the matching rows with "Activa" / "Inactiva" badges.
- [x] Searching "interna 1" with "Todas" shows exactly "Empresa interna 10" to "Empresa interna 19", and `q`, `status` and `page` are in the URL.
- [x] With the seed, the list shows 25 rows on page 1 and 3 on page 2. "Página 1 de 2" is shown, "Anterior" is disabled on page 1 and "Siguiente" on the last page. `?page=99` shows the last page and `?page=abc` shows page 1.
- [x] A search with no matches shows "No hay resultados para «q»."; with no companies at all, the list shows the empty state with "Agregar empresa interna".
- [x] Creating a company with a valid name shows "Empresa guardada." and the company appears in the list.
- [x] An empty name shows "Escribe el nombre." next to the field. A 101-character name shows "El nombre no puede pasar de 100 caracteres.", and the typed value is kept.
- [x] Creating or renaming to the name of an active company (in any case) shows "Ya existe una empresa con ese nombre."; for an inactive company, "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista."
- [x] Editing a company changes its name; `/internal-companies/<unknown-uuid>/edit` and `/internal-companies/abc/edit` show the not-found page.
- [x] "Desactivar" opens a dialog that names the company. Confirming sets `active = false`, shows "Empresa desactivada." and the row leaves the "Activas" list; "Cancelar" changes nothing.
- [x] "Reactivar" on an inactive company sets `active = true` and shows "Empresa reactivada."
- [x] On a phone-width screen, the list shows stacked cards with no horizontal scroll.
- [x] Every Server Action checks the session and validates input with Zod on the server.
- [x] Every created module has a TSDoc header and every exported function, component, action, type and schema has a TSDoc comment. Vendored `src/components/ui/` files and the generated `database.types.ts` are excluded.
- [x] `docs/database.md`, `docs/ui-ux.md`, `docs/architecture.md`, `docs/roadmap.md`, their `docs/es/` copies, `CLAUDE.md` and both READMEs are updated.

## Decisions

- **Yes:** this spec covers only internal companies; client companies get their own spec (`03-client-companies`). **No:** both company catalogs in one spec, which mixed two tables and two sections. *(Changed 2026-12-10: the first draft, `02-companies`, covered both.)*
- **Yes:** inactive companies remain visible through the "Inactivas" / "Todas" filter and can be reactivated. **No:** hiding them for good, which would leave mistakes fixable only in the database.
- **Yes:** names unique case-insensitively, including inactive rows, enforced by a unique index on `lower(name)`, with a message that points to reactivation. **No:** uniqueness only among active rows, which allows two "ACME" rows after a reactivation. **No:** no uniqueness, which makes company names ambiguous.
- **Yes:** "new" and "edit" as their own pages. **No:** a dialog over the list, which needs more client code for a one-field form.
- **Yes:** search, status filter and server-side pagination (25 per page, Anterior / Siguiente), as decided by the team, even though there will probably be few internal companies. The seed has 30 companies so pagination can be checked. **No:** "load more", which needs client state.
- **Yes:** case-insensitive "contains" search (`ilike`). **No:** accent-insensitive search; it needs the `unaccent` extension and an immutable wrapper function.
- **Yes:** search, filter and pagination as URL parameters read by the Server Component (GET forms and links). **No:** client-side state or live search.
- **Yes:** `search-box`, `status-filter` and `pagination-links` colocated in `internal-companies/_components/`, because this is their only user. They move to `src/components/` when another list needs them ([coding-guidelines.md §2](../docs/coding-guidelines.md#2-simplicity-rules) and §3). `list-params.ts` lives in `src/lib/` because it is pure logic with tests.
- **Yes:** `select`, `insert`, `update` and `delete` RLS policies for `authenticated`, as chosen by the team and consistent with [database.md](../docs/database.md#row-level-security) ("read and write every table"). The app itself only soft-deletes ([BR-13](../docs/business-rules.md#br-13-soft-delete)).
- **Yes:** generated Supabase types from this spec on, as [coding-guidelines.md §4](../docs/coding-guidelines.md#4-typescript) requires once a table exists.
- **Yes:** create and edit actions return an `InternalCompanyFormState`, as `signIn` does with `LoginState`, so the error appears next to the field and the typed value is kept. Deactivate and reactivate return `ActionResult`.
- **Yes:** name 1–100 characters, trimmed, enforced by both Zod and a database check.
- **No:** active-link highlighting in the menu or physical deletion from the app (YAGNI for this spec).

## Risks

| Risk | Mitigation |
|---|---|
| Supabase returns an error when the requested range is past the last row | The data function clamps the page to the last page before querying the range; tested by `?page=99` in the acceptance criteria |
| A `delete` policy allows physical deletion from outside the app (e.g. the API with a user session) | Accepted by the team; the app offers no delete and users are created only by an administrator |
| `%` or `_` in the search term act as wildcards | Escaped before calling `ilike` |
| Generated types drift from the migrations | `npm run db:types` after every migration, documented in the READMEs; typecheck fails on mismatches in used columns |

## What is **not** in this spec

- Client companies.
- Physical deletion from the app.
- Accent-insensitive search.
- Templates per internal company and spreadsheet import.

Each one of those, if it lands, goes in its own spec.
