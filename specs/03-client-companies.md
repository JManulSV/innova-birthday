# SPEC 03 — Client companies

> **Status:** Implemented
> **Depends on:** SPEC 02
> **Date:** 2026-12-11
> **Objective:** Let signed-in users list, search, create, edit, deactivate and reactivate client companies (name and optional notes), stored in Supabase with RLS.

## Why this spec exists

It is the second spec of Stage 1 ([roadmap](../docs/roadmap.md)). Client companies are the companies clients belong to; a client has at most one, and several clients can share one ([glossary.md](../docs/glossary.md)). The catalog must exist before `04-clients`, which links clients to it. It follows the list and form patterns that [spec 02](02-internal-companies.md) introduced, and moves the shared list controls to `src/components/` now that a second list needs them.

## Scope

**In:**

- One migration that creates `client_companies` as in [database.md](../docs/database.md), plus:
  - a length check on `name` (1–100) and on `notes` (at most 500);
  - a case-insensitive unique name, counting inactive rows;
  - RLS enabled, with `select`, `insert`, `update` and `delete` policies for `authenticated` and nothing for `anon`;
  - table privileges for `authenticated` and none for `anon`, in the same migration ([database.md, Row Level Security](../docs/database.md#row-level-security)).
- Regenerated Supabase types (`npm run db:types`).
- 30 fake client companies in `supabase/seed.sql`.
- Moving `search-box`, `status-filter` and `pagination-links` from `internal-companies/_components/` to `src/components/`, with the list path as a prop, so both lists use them.
- The **Empresas cliente** section at `/client-companies`, with a list, a "new" page and an "edit" page (fields: name, notes). The list behaves like the internal companies list in spec 02:
  - search by name only (contains, case-insensitive) in `?q=`;
  - status filter **Activas / Inactivas / Todas** in `?status=`, default **Activas**;
  - server-side pagination, 25 per page, in `?page=`;
  - sorted by name; columns name and status only (notes are not shown in the list);
  - row actions menu: **Editar**, and **Desactivar** or **Reactivar**;
  - table on desktop, stacked cards on phones;
  - empty state, "no results" state and a loading skeleton.
- Deactivation as a soft delete ([BR-13](../docs/business-rules.md#br-13-soft-delete)) with a confirmation dialog; reactivation without a dialog.
- An "Empresas cliente" link in the side menu (desktop and mobile).
- Updates to the global documents (and their `docs/es/` copies) that this spec changes.

**Out of scope (for future specs):**

- Clients (`clients`): spec `04-clients`.
- Blocking deactivation of a company with active clients ([BR-12](../docs/business-rules.md#br-12-company-deactivation)): spec `04-clients` adds it to both company catalogs once the `clients` table exists. Until then, deactivation is always allowed.
- Showing notes in the list or searching by notes.
- Physical deletion from the app. The `delete` RLS policy exists, but no screen or action uses it.
- Accent-insensitive search.
- Highlighting the active menu link.
- Import from a spreadsheet (Stage 5).

## Data model

### Migration `supabase/migrations/<timestamp>_client_companies.sql`

```sql
create table client_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  notes text check (notes is null or char_length(notes) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index client_companies_name_uniq on client_companies (lower(name));

alter table client_companies enable row level security;
-- Policies select, insert, update and delete
-- `to authenticated using (true) with check (true)`. No policy for anon.

grant select, insert, update, delete on public.client_companies to authenticated;
revoke all on public.client_companies from anon;
```

Uniqueness counts inactive companies on purpose, as in spec 02: an inactive company is reactivated instead of being created again. A client company may share a name with an internal company; they are separate tables.

Empty notes are stored as `null`, never as an empty string (hence the `between 1 and 500` check).

### Form schema

`src/app/(app)/client-companies/schema.ts`:

```ts
const clientCompanySchema = z.object({
  name: z.string().trim().min(1).max(100),
  // min: "Escribe el nombre."  max: "El nombre no puede pasar de 100 caracteres."
  notes: z.string().trim().max(500).transform((v) => (v === "" ? null : v)),
  // max: "Las notas no pueden pasar de 500 caracteres."
});
type ClientCompanyInput = z.infer<typeof clientCompanySchema>;
```

### Form state

Same shape as `InternalCompanyFormState` in spec 02:

```ts
type ClientCompanyFormState = {
  values: { name: string; notes: string };          // typed values, kept after an error
  fieldErrors?: { name?: string; notes?: string };  // Zod or duplicate-name message
  error?: string;                                   // general error
  ok?: true;                                        // saved: toast and go to the list
};
```

A duplicate name (Postgres `23505`) sets `fieldErrors.name` with the spec 02 messages: "Ya existe una empresa con ese nombre." (active) or "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista." (inactive).

Deactivate and reactivate return `ActionResult` (`src/lib/action-result.ts`).

### Shared list controls

Moved from `src/app/(app)/internal-companies/_components/` to `src/components/`, with the same behavior. Each one receives the list path instead of the hard-coded `/internal-companies`:

```ts
SearchBox({ basePath, q, status })
StatusFilterLinks({ basePath, q, status })        // other props unchanged
PaginationLinks({ basePath, q, status, page, totalPages })
```

`list-params.ts` does not change.

### Data access

`src/lib/db/client-companies.ts` (server-only, session client, typed with `database.types.ts`), mirroring `internal-companies.ts`:

```ts
listClientCompanies({ q, status, page }): Promise<{ rows: ClientCompany[]; total: number; page: number }>
getClientCompany(id): Promise<ClientCompany | null>
insertClientCompany(input): Promise<...>   // new id or the duplicate-name case
updateClientCompany(id, input): Promise<...>
setClientCompanyActive(id, active): Promise<void>
```

`ClientCompany` comes from `database.types.ts`. Search, filter, escaped wildcards and page clamping work as in spec 02.

### Seed

`supabase/seed.sql` adds fake data only: 30 client companies, "Empresa cliente 01" to "Empresa cliente 30". "Empresa cliente 29" and "Empresa cliente 30" are inactive, so 28 are active. Every fifth company (05, 10, 15, 20, 25, 30) has the note "Nota de prueba."; the others have `null`.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Menu and page titles | "Empresas cliente", "Nueva empresa cliente", "Editar empresa cliente" |
| List | As in spec 02: "Agregar", "Buscar por nombre", "Buscar", "Activas", "Inactivas", "Todas", "Activa", "Inactiva", columns "Nombre", "Estado" |
| Row actions | "Editar", "Desactivar", "Reactivar" |
| Pagination | "Anterior", "Siguiente", "Página N de M" |
| Empty state | "No hay empresas cliente." + "Agregar empresa cliente" |
| No results | "No hay resultados para «q»." |
| Form | Field "Nombre" (required); field "Notas" (optional, multi-line); buttons "Guardar", "Cancelar" |
| Deactivate dialog | Title "¿Desactivar «Name»?"; text "Dejará de aparecer en la lista de activas. Puedes reactivarla después."; buttons "Cancelar", "Desactivar" |
| Toasts | "Empresa guardada.", "Empresa desactivada.", "Empresa reactivada." |

### Resulting structure

```
supabase/
  migrations/<timestamp>_client_companies.sql
  seed.sql                         + fake client companies
src/
  app/(app)/
    layout.tsx                     + "Empresas cliente" menu link
    internal-companies/
      page.tsx                     imports the controls from src/components/
      _components/                 - search-box, status-filter, pagination-links (moved)
    client-companies/
      page.tsx, loading.tsx, actions.ts, schema.ts, schema.test.ts
      new/page.tsx
      [id]/edit/page.tsx
      _components/
        client-company-form.tsx
        client-company-row-actions.tsx
  components/
    search-box.tsx, status-filter.tsx, pagination-links.tsx   (moved, with basePath)
    ui/                            + textarea
  lib/db/
    database.types.ts              regenerated
    client-companies.ts
```

## Implementation plan

1. **Migration.** Create `supabase/migrations/<timestamp>_client_companies.sql` with the table, checks, unique index, RLS, four policies and the grants ([Data model](#data-model)). Check: `npm run db:reset` applies it; local Studio shows RLS enabled; a REST `select` with only the anon key returns no rows; inserting "acme" after "ACME" fails; inserting `notes = ''` fails.
2. **Seed and generated types.** Add the 30 fake client companies to `supabase/seed.sql` and run `npm run db:types`. Check: `npm run db:reset` loads 30 client companies (28 active, 6 with notes) and `npm run typecheck` passes.
3. **Move the shared list controls.** Move `search-box.tsx`, `status-filter.tsx` and `pagination-links.tsx` to `src/components/`, add the `basePath` prop, update their TSDoc, and update `internal-companies/page.tsx`. Check: `npm run typecheck`, `npm run lint` and `npm run build` pass, and in the browser the internal companies list still searches, filters and paginates as before.
4. **Data access.** Create `src/lib/db/client-companies.ts` with the functions in [Data model](#data-model). Check: `npm run typecheck` and `npm run build` pass.
5. **List page.** Add the shadcn/ui `textarea` component (used in step 6). Create `/client-companies` (`page.tsx`, `loading.tsx`) with the shared controls, the table/cards layout, the empty and no-results states, and the "Empresas cliente" menu link. Check: with the seed, the list shows page 1 of 2, search and filter work, and the menu link opens it.
6. **Create, edit, deactivate and reactivate.**
   - Create `schema.ts` + `schema.test.ts`. The tests cover: trimming the name; an empty name; a 101-character name; empty or blank notes → `null`; trimmed notes; 500-character notes accepted; 501-character notes rejected.
   - Create `actions.ts` with `createClientCompany`, `updateClientCompany`, `deactivateClientCompany` and `reactivateClientCompany`. Each calls `requireUser()`, validates with Zod (and the id with `z.uuid()`) and calls `revalidatePath`.
   - Create the "new" and "edit" pages. Edit shows `notFound()` for an unknown or invalid id.
   - Create `client-company-form.tsx` and `client-company-row-actions.tsx` (client components), with the deactivate dialog and the toasts.

   Check: in the browser, create a company with and without notes, edit its notes, clear them, deactivate and reactivate it, and try a duplicate name in a different case; `npm test` passes.
7. **Documentation.** Update each document below and its Spanish copy in `docs/es/`, bumping the version and adding a "Changes" line:
   - `docs/database.md`: the length checks (name and notes) and the case-insensitive unique index on `client_companies`; its RLS policies and grants.
   - `docs/architecture.md` §3: `(app)/client-companies/`, `db/client-companies.ts`, and the shared list controls in `src/components/`.
   - `docs/ui-ux.md` §3: optional multi-line fields (notes) store an empty value as nothing; list controls are shared components.
   - `docs/roadmap.md`: the status of `03-client-companies`.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [ ] `npm run db:reset` applies the migration and the seed with no errors; `client_companies` has 30 rows, 28 active and 6 with notes.
- [ ] RLS is enabled on `client_companies`; a request with only the anon key reads no rows and cannot insert.
- [ ] `authenticated` has `select`, `insert`, `update` and `delete` privileges on `client_companies`; `anon` has none.
- [ ] The database rejects a second client company whose name differs only in case, notes longer than 500 characters, and empty-string notes.
- [ ] `src/lib/db/client-companies.ts` uses the row type from the regenerated `database.types.ts` (no hand-written row type).
- [ ] `search-box.tsx`, `status-filter.tsx` and `pagination-links.tsx` live in `src/components/`, no longer exist in `internal-companies/_components/`, and both lists use them.
- [ ] The internal companies list still passes the search, filter and pagination criteria of spec 02 (searching "interna 1" with "Todas" shows "Empresa interna 10" to "19"; `?page=99` shows the last page).
- [ ] The side menu (desktop and mobile) has an "Empresas cliente" link that opens `/client-companies`.
- [ ] The list shows only active client companies by default, sorted by name, with columns "Nombre" and "Estado"; "Inactivas" and "Todas" show the matching rows with "Activa" / "Inactiva" badges.
- [ ] Searching "cliente 1" with "Todas" shows exactly "Empresa cliente 10" to "Empresa cliente 19", and `q`, `status` and `page` are in the URL.
- [ ] With the seed, the list shows 25 rows on page 1 and 3 on page 2, with "Página 1 de 2". `?page=99` shows the last page and `?page=abc` shows page 1.
- [ ] A search with no matches shows "No hay resultados para «q»."; with no client companies, the list shows the empty state with "Agregar empresa cliente".
- [ ] Creating a client company with a valid name and no notes shows "Empresa guardada." and stores `notes` as `null`; with notes, the notes are stored trimmed.
- [ ] An empty name shows "Escribe el nombre."; a 101-character name shows "El nombre no puede pasar de 100 caracteres."; 501-character notes show "Las notas no pueden pasar de 500 caracteres."; in all three cases the typed values are kept.
- [ ] Creating or renaming to the name of an active client company (any case) shows "Ya existe una empresa con ese nombre."; for an inactive one, "Ya existe una empresa inactiva con ese nombre. Reactívala desde la lista."
- [ ] Editing a client company shows its current name and notes; clearing the notes stores `null`. `/client-companies/<unknown-uuid>/edit` and `/client-companies/abc/edit` show the not-found page.
- [ ] "Desactivar" opens a dialog that names the company. Confirming sets `active = false`, shows "Empresa desactivada." and the row leaves the "Activas" list; "Cancelar" changes nothing.
- [ ] "Reactivar" on an inactive client company sets `active = true` and shows "Empresa reactivada."
- [ ] On a phone-width screen, the list shows stacked cards and the form has no horizontal scroll.
- [ ] Every Server Action checks the session and validates input with Zod on the server.
- [ ] `npm test` covers `clientCompanySchema` with the cases listed in step 6.
- [ ] Every created or moved module has a TSDoc header and every exported function, component, action, type and schema has a TSDoc comment (vendored `src/components/ui/` and generated `database.types.ts` excluded).
- [ ] `docs/database.md`, `docs/architecture.md`, `docs/ui-ux.md`, `docs/roadmap.md` and their `docs/es/` copies are updated.

## Decisions

- **Yes:** same list, form, uniqueness and soft-delete behavior as spec 02, so both catalogs work the same way. **No:** a different flow for client companies.
- **Yes:** names unique case-insensitively, counting inactive rows, with the message that points to reactivation. **No:** uniqueness only among active rows, or no uniqueness (same reasons as spec 02).
- **Yes:** notes optional, trimmed, at most 500 characters, empty stored as `null`, enforced by Zod and a database check. Shown only in the form. **No:** notes in the list or in the search, which add a column and a second search field for little value. **No:** 2000 characters; 500 is enough for a short internal note.
- **Yes:** move `search-box`, `status-filter` and `pagination-links` to `src/components/` with a `basePath` prop, as spec 02 planned when a second list needs them. **No:** a copy per section, which `04-clients` would make a third copy of.
- **Yes:** a form, row-actions component and data file of its own (`client-companies.ts`). **No:** a generic "company" component or data layer shared with internal companies; the forms differ (notes) and `04-clients` adds different checks, so sharing now is premature abstraction.
- **Yes:** BR-12 (no deactivation with active clients) is added by `04-clients` to both company catalogs. **No:** a check in this spec that always passes, which is speculative code with no table to query.
- **Yes:** same toast and duplicate-name texts as spec 02, as chosen by the team. **No:** texts that say "empresa cliente" in every toast.
- **Yes:** 30 fake client companies, 2 inactive, some with notes, so pagination and notes can be checked with the seed.
- **Yes:** grants in the same migration as the table, following the spec 02 fix ([database.md](../docs/database.md#row-level-security)).

## Risks

| Risk | Mitigation |
|---|---|
| Moving the list controls breaks the internal companies list | Step 3 is its own step, checked in the browser and by an acceptance criterion that re-runs spec 02's list checks |
| Missing grants make production fail with `permission denied` (as in spec 02) | Grants in the same migration; acceptance criterion checks them |
| Blank notes stored as `''` and `null` inconsistently | Zod turns blank into `null`, and the database check rejects `''` |
| A client company is deactivated while clients use it | No clients exist yet; `04-clients` adds the BR-12 check before clients can be linked |

## What is **not** in this spec

- Clients and the BR-12 deactivation check.
- Notes in the list or in the search.
- Physical deletion from the app.
- Accent-insensitive search.
- Spreadsheet import.

Each one of those, if it lands, goes in its own spec.
