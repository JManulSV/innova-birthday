# SPEC 04 — Clients

> **Status:** Implemented
> **Depends on:** SPEC 02, SPEC 03
> **Date:** 2026-12-11
> **Objective:** Let signed-in users manage clients (create, edit, search, filter, deactivate and reactivate) linked to one internal company and optionally one client company, and block deactivating a company that still has active clients.

## Why this spec exists

It closes Stage 1 ([roadmap](../docs/roadmap.md)). Clients are the people the greetings are for, and this spec is the first one that links two catalogs: each client has exactly one internal company and at most one client company ([product-spec.md §6](../docs/product-spec.md#6-decisions-taken)). It is also the spec that makes [BR-12](../docs/business-rules.md#br-12-company-deactivation) real: [spec 02](02-internal-companies.md) and [spec 03](03-client-companies.md) deliberately left the check out because there was no `clients` table to query.

## Scope

**In:**

- One migration that creates the `gender` enum and the `clients` table as in [database.md](../docs/database.md), plus:
  - length checks on `full_name` (1–100), `email` (1–254), `phone` (1–20, digits, spaces, `+`, `-` and parentheses only), `notes` (1–500) and `birth_date` (1900-01-01 or later), so empty strings are never stored;
  - a stored generated column `birth_month` (1–12) to filter by month;
  - the `updated_at` trigger, the first one in the project;
  - RLS enabled, with `select`, `insert`, `update` and `delete` policies for `authenticated` and nothing for `anon`;
  - table privileges for `authenticated` and none for `anon`, in the same migration ([database.md, Row Level Security](../docs/database.md#row-level-security)).
- Regenerated Supabase types (`npm run db:types`).
- 40 fake clients in `supabase/seed.sql`.
- Pure domain functions for dates, in `src/lib/domain/`, with tests.
- The **Clientes** section at `/clients`, with a list, a "new" page and an "edit" page. Fields: full name, birth date, gender, internal company (required), client company (optional), email, phone and notes.
- On the list:
  - search by full name only (contains, case-insensitive) in `?q=`;
  - filters in the URL: status **Activas / Inactivas / Todas** (`?status=`, default **Activas**), birth month (`?month=`, default **Todos los meses**), internal company (`?internalCompany=`) and client company (`?clientCompany=`, with an option for clients without one);
  - server-side pagination, 25 per page, in `?page=`;
  - sorted by full name; columns name, birth date, internal company, client company and status;
  - row actions menu: **Editar**, and **Desactivar** or **Reactivar**;
  - table on desktop, stacked cards on phones;
  - empty state, "no results" state and a loading skeleton.
- Deactivation as a soft delete ([BR-13](../docs/business-rules.md#br-13-soft-delete)) with a confirmation dialog; reactivation without a dialog, blocked when one of the client's companies is inactive.
- **BR-12** in both company catalogs: deactivating an internal or client company that has active clients is refused, with the number of clients.
- A "Clientes" link in the side menu (desktop and mobile).
- Updates to the global documents (and their `docs/es/` copies) that this spec changes.

**Out of scope (for future specs):**

- Client birth dates without a year, and the Stage 5 rule for them. `birth_date` stays a full date.
- Duplicate detection (same name and birth date). Duplicates are allowed.
- A read-only client detail page. The edit page shows all the data.
- Searching by email, phone or notes, and showing notes or contact data in the list.
- Accent-insensitive search.
- Physical deletion from the app. The `delete` RLS policy exists, but no screen or action uses it.
- Greetings, templates and summaries that read clients (Stages 2 to 6).
- Import from a spreadsheet (Stage 5).
- Moving a client to another company in bulk.

## Data model

### Migration `supabase/migrations/<timestamp>_clients.sql`

The timestamp must be later than `20261211200000_client_companies.sql`.

```sql
create type gender as enum ('female','male','unspecified');

create table clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 100),
  email text check (email is null or char_length(email) between 1 and 254),
  phone text check (phone is null or phone ~ '^[0-9 +()-]{1,20}$'),
  birth_date date not null check (birth_date >= date '1900-01-01'),
  birth_month smallint generated always as (extract(month from birth_date)::smallint) stored,
  gender gender not null default 'unspecified',
  internal_company_id uuid not null references internal_companies(id),
  client_company_id uuid references client_companies(id),
  notes text check (notes is null or char_length(notes) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_birthday_idx
  on clients ((extract(month from birth_date)), (extract(day from birth_date)));

create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger clients_set_updated_at before update on clients
  for each row execute function set_updated_at();

alter table clients enable row level security;
-- Policies select, insert, update and delete
-- `to authenticated using (true) with check (true)`. No policy for anon.

grant select, insert, update, delete on public.clients to authenticated;
revoke all on public.clients from anon;
```

Why `birth_month` is stored: the list filters by month, and PostgREST cannot filter on `extract(...)` directly. A stored generated column keeps the query a plain `.eq()`. The expression index stays for Stage 6, which needs the month and the day together.

Empty values are stored as `null`, never as `''`. Blank email, phone and notes become `null` in Zod, and the checks reject `''`.

Clients are not unique: two clients may share a name and a birth date ([Decisions](#decisions)).

### Domain functions

`src/lib/domain/` is created by this spec ([implementation-guidelines.md §3](../docs/implementation-guidelines.md#3-during-each-step)). Both modules are pure except for the clock, which is passed in:

```ts
// src/lib/domain/mexico-date.ts
todayInMexico(now?: Date): string                       // "YYYY-MM-DD" in America/Mexico_City

// src/lib/domain/birth-date.ts
isValidBirthDate(value: string, today: string): boolean  // real calendar date, 1900-01-01 <= value <= today
formatBirthDate(value: string): string                   // "YYYY-MM-DD" → "DD/MM/YYYY"
```

`isValidBirthDate` rejects `2026-02-30` and `1993-02-29`, accepts `1992-02-29`, and rejects dates after `today` ([BR-05](../docs/business-rules.md#br-05-february-29) covers the day itself).

### Form schema

`src/app/(app)/clients/schema.ts`:

```ts
const clientSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  birthDate: z.string().refine((v) => isValidBirthDate(v, todayInMexico()), /* message below */),
  gender: z.enum(["female", "male", "unspecified"]),
  internalCompanyId: z.uuid(),
  clientCompanyId: z.uuid().nullable(),                  // "" from the form → null
  email: z.string().trim().max(254)
    .transform((v) => (v === "" ? null : v))
    .pipe(z.email().nullable()),
  phone: z.string().trim().max(20)
    .regex(/^[0-9 +()-]*$/)
    .transform((v) => (v === "" ? null : v)),
  notes: z.string().trim().max(500).transform((v) => (v === "" ? null : v)),
});
type ClientInput = z.infer<typeof clientSchema>;
```

Messages are in [Interface text](#interface-text-spanish).

Validation of the company links is in the action, not in the schema: the internal company must be active ("Elige una empresa interna activa."), and the client company, if set, must be active ("Elige una empresa cliente activa.").

### Form state

Same shape as the company forms:

```ts
type ClientFormState = {
  values: {                                  // typed values, kept after an error
    fullName: string; birthDate: string; gender: Gender;
    internalCompanyId: string; clientCompanyId: string;
    email: string; phone: string; notes: string;
  };
  fieldErrors?: Partial<Record<keyof ClientFormState["values"], string>>;
  error?: string;                            // general error
  ok?: true;                                 // saved: toast and go to the list
};
```

Deactivate and reactivate return `ActionResult` (`src/lib/action-result.ts`). A refused deactivation of a company (BR-12) returns `ActionResult` with the message in [Interface text](#interface-text-spanish).

### List parameters

`src/lib/list-params.ts` gets one more pure function, tested in `list-params.test.ts`:

```ts
parseMonth(raw: string | string[] | undefined): number | undefined   // "1".."12" → number; anything else → undefined (all months)
```

The company filters (`internalCompany`, `clientCompany`) are UUIDs. Anything that is not a valid UUID is ignored, as an unknown status is.

### Data access

`src/lib/db/clients.ts` (server-only, session client, typed with `database.types.ts`):

```ts
listClients({ q, status, month, internalCompany, clientCompany, page }):
  Promise<{ rows: ClientRow[]; total: number; page: number }>
getClient(id): Promise<ClientRow | null>
insertClient(input): Promise<void>
updateClient(id, input): Promise<void>
setClientActive(id, active): Promise<void>
countActiveClients({ internalCompanyId } | { clientCompanyId }): Promise<number>
listSelectableCompanies(): Promise<{ internal: CompanyOption[]; client: CompanyOption[] }>  // active only
```

`ClientRow` is the `clients` row joined with the two company names, from `database.types.ts`. Search, status filter, page clamping and escaped wildcards work as in spec 02. `month` filters on `birth_month`.

### BR-12 in the company catalogs

`src/app/(app)/internal-companies/actions.ts` and `src/app/(app)/client-companies/actions.ts` change `deactivate…` only: before deactivating, they call `countActiveClients` and refuse when the count is greater than zero. Reactivation and everything else are unchanged.

### Seed

`supabase/seed.sql` adds fake data only: 40 clients named "Cliente de prueba 01" to "Cliente de prueba 40".

- Client `i` is born on the 15th of month `((i − 1) mod 12) + 1`, in year `1975 + i`. Exception: client 14 is born on `1992-02-29` (not `1989-02-15`), so February has a leap-day birthday.
- Client `i` belongs to "Empresa interna 01" when `i` is odd and to "Empresa interna 02" when `i` is even.
- Client `i` has no client company when `i` is a multiple of 3. Otherwise it belongs to "Empresa cliente 01" when `i` is odd and to "Empresa cliente 02" when `i` is even.
- Gender cycles through `female`, `male` and `unspecified` by `i`.
- Clients 39 and 40 are inactive, so 38 are active.
- Email and phone are set for every client; notes are set for clients 05, 10, 15, 20, 25, 30, 35 and 40 with "Nota de prueba.", and `null` for the others.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Menu and page titles | "Clientes", "Nuevo cliente", "Editar cliente" |
| List | As in spec 02: "Agregar", "Buscar por nombre", "Buscar", "Activas", "Inactivas", "Todas", "Activo", "Inactivo" |
| Filters | Labels "Mes de nacimiento", "Empresa interna", "Empresa cliente"; options "Todos los meses", "Todas las empresas", "Sin empresa cliente"; button "Filtrar" |
| Months | "Enero" to "Diciembre" |
| Columns | "Nombre", "Fecha de nacimiento", "Empresa interna", "Empresa cliente", "Estado" |
| Row actions | "Editar", "Desactivar", "Reactivar" |
| Pagination | "Anterior", "Siguiente", "Página N de M" |
| Empty state | "No hay clientes." + "Agregar cliente" |
| No results | "No hay resultados para «q»." |
| Form labels | "Nombre completo", "Fecha de nacimiento", "Sexo" (options "Femenino", "Masculino", "Sin especificar"), "Empresa interna", "Empresa cliente" (option "Ninguna"), "Correo electrónico", "Teléfono", "Notas"; buttons "Guardar", "Cancelar" |
| Validation | "Escribe el nombre completo." · "El nombre no puede pasar de 100 caracteres." · "Escribe la fecha de nacimiento." · "La fecha de nacimiento no es válida." · "La fecha de nacimiento no puede ser posterior a hoy." · "La fecha de nacimiento debe ser de 1900 o después." · "Elige la empresa interna." · "Elige una empresa interna activa." · "Elige una empresa cliente activa." · "El correo electrónico no es válido." · "El teléfono solo puede tener números, espacios, +, - y paréntesis." · "Las notas no pueden pasar de 500 caracteres." |
| Reactivation blocked | "No se puede reactivar: la empresa interna «Name» está inactiva. Reactívala primero." (same for the client company, with "empresa cliente") |
| Deactivate dialog | Title "¿Desactivar «Name»?"; text "Dejará de aparecer en la lista de activos. Puedes reactivarlo después."; buttons "Cancelar", "Desactivar" |
| BR-12 refusal (companies) | "No se puede desactivar: tiene N clientes activos. Reasígnalos primero." (singular for N = 1: "tiene 1 cliente activo") |
| Toasts | "Cliente guardado.", "Cliente desactivado.", "Cliente reactivado." |

### Resulting structure

```
supabase/
  migrations/<timestamp>_clients.sql
  seed.sql                           + fake clients
src/
  app/(app)/
    layout.tsx                       + "Clientes" menu link
    internal-companies/actions.ts    + BR-12 check on deactivate
    client-companies/actions.ts      + BR-12 check on deactivate
    clients/
      page.tsx, loading.tsx, actions.ts, schema.ts, schema.test.ts
      new/page.tsx
      [id]/edit/page.tsx
      _components/
        client-filters.tsx           GET form: month, internal company, client company
        client-form.tsx
        client-row-actions.tsx
  components/
    search-box.tsx, status-filter.tsx, pagination-links.tsx   + optional `keep` prop
    ui/                              + select (if not present), label, input
  lib/
    list-params.ts                   + parseMonth
    list-params.test.ts              + parseMonth cases
    domain/
      mexico-date.ts, mexico-date.test.ts
      birth-date.ts, birth-date.test.ts
    db/
      database.types.ts              regenerated
      clients.ts
```

## Implementation plan

1. **Migration.** Create `supabase/migrations/<timestamp>_clients.sql` with the enum, the table, the checks, the stored `birth_month`, the expression index, the `updated_at` trigger, RLS, the four policies and the grants ([Data model](#data-model)). Check: `npm run db:reset` applies it; a REST `select` with only the anon key returns no rows; inserting `email = ''`, `phone = 'abc'` or `notes = ''` fails; `birth_month` is 2 for a client born on `1992-02-29`.
2. **Seed and generated types.** Add the 40 fake clients to `supabase/seed.sql` and run `npm run db:types`. Check: `npm run db:reset` loads 40 clients (38 active, 8 with notes), and `npm run typecheck` passes.
3. **Domain functions.** Create `src/lib/domain/mexico-date.ts`, `birth-date.ts` and their tests. The tests cover:
   - an instant of 2026-12-12 03:00 UTC gives "2026-12-11" in Mexico;
   - `isValidBirthDate`: a valid date, `2026-02-30`, `1993-02-29`, `1992-02-29`, `1899-12-31`, `1900-01-01`, today and tomorrow;
   - `formatBirthDate("1990-01-02")` gives "02/01/1990".

   Check: `npm test` passes.
4. **List parameters.** Add `parseMonth` to `src/lib/list-params.ts` and its tests: missing, `""`, `"0"`, `"13"`, `"abc"` and repeated values give `undefined`; `"1"` and `"12"` give 1 and 12. Check: `npm test` passes.
5. **Shared list controls.** Add an optional `keep?: Record<string, string>` prop to `SearchBox`, `StatusFilterLinks` and `PaginationLinks`. It holds the other URL parameters to keep, as hidden inputs in the search form and as query parameters in the links. Without the prop their behavior is unchanged. Check: `npm run typecheck` and `npm run build` pass, and the internal companies list still searches, filters and paginates as in spec 02.
6. **Data access.** Create `src/lib/db/clients.ts` with the functions in [Data model](#data-model), including the month filter on `birth_month`, the company names join, the active-company options and `countActiveClients`. Check: `npm run typecheck` and `npm run build` pass.
7. **List page.** Create `/clients` (`page.tsx`, `loading.tsx`) with the shared controls, `client-filters.tsx`, the table/cards layout, the empty and no-results states and the "Clientes" menu link. Check: with the seed, the list shows page 1 of 2; the search, the status filter and the month filter work and are in the URL; the menu link opens the page.
8. **Create and edit.**
   - Create `schema.ts` and `schema.test.ts`. The tests cover `clientSchema` with: trimming the name; an empty name; a 101-character name; an invalid birth date and a future one; blank email, phone and notes becoming `null`; an invalid email; a phone with letters; 500-character notes accepted and 501 rejected.
   - Create `actions.ts` with `createClient` and `updateClient`. Each calls `requireUser()`, validates with Zod (and the id with `z.uuid()`), checks that the chosen companies are active, and calls `revalidatePath`.
   - Create the "new" and "edit" pages and `client-form.tsx`. Edit shows `notFound()` for an unknown or invalid id.

   Check: in the browser, create a client with and without a client company, edit it, clear its email and notes, and try an invalid email and a future date; `npm test` passes.
9. **Deactivate and reactivate.**
   - Add `deactivateClient` and `reactivateClient` to `actions.ts`. Reactivation checks both companies and refuses when one is inactive.
   - Create `client-row-actions.tsx` with the deactivate dialog and the toasts.

   Check: in the browser, deactivate a client (the dialog names it; "Cancelar" changes nothing), reactivate it, and reactivate a client whose internal company is inactive and see the refusal.
10. **BR-12 in the company catalogs.** Add the active-client check to `deactivate…` in `internal-companies/actions.ts` and `client-companies/actions.ts`, and show the refusal text in their row actions. Check: in the browser, deactivating an internal company with active clients shows the refusal with the right count, and the same for a client company; deactivating a company with no active clients still works.
11. **Documentation.** Update each document below and its Spanish copy in `docs/es/`, bumping the version and adding a "Changes" line:
    - `docs/database.md`: the `clients` table, its checks, the stored `birth_month`, the `updated_at` trigger, its RLS policies and grants.
    - `docs/architecture.md` §3: `(app)/clients/`, `db/clients.ts`, `src/lib/domain/`.
    - `docs/ui-ux.md` §3: the clients list filters (month, internal company, client company, status) and BR-12 refusals.
    - `docs/roadmap.md`: the status of `04-clients`, and Stage 1 marked as done when its acceptance criteria pass in production.

    Check: `npm run format:check` passes and the Spanish copies match the English ones.

## Acceptance criteria

- [x] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [x] `npm run db:reset` applies the migration and the seed with no errors; `clients` has 40 rows, 38 of them active and 8 with notes.
- [x] RLS is enabled on `clients`; a request with only the anon key reads no rows and cannot insert.
- [x] `authenticated` has `select`, `insert`, `update` and `delete` privileges on `clients`; `anon` has none.
- [x] The database rejects empty-string email, phone and notes, a phone with letters, and a birth date before 1900-01-01.
- [x] `birth_month` is stored and equals the month of `birth_date`; the client born on `1992-02-29` has `birth_month` 2.
- [x] Updating a client changes `updated_at`.
- [x] `src/lib/db/clients.ts` uses row types from the regenerated `database.types.ts` (no hand-written row type).
- [x] The list shows only active clients by default, sorted by full name, with columns "Nombre", "Fecha de nacimiento", "Empresa interna", "Empresa cliente" and "Estado".
- [x] With the seed, the list shows 25 rows on page 1 and 13 on page 2, with "Página 1 de 2". `?page=99` shows the last page and `?page=abc` shows page 1.
- [x] Searching "prueba 1" with "Todas" shows exactly "Cliente de prueba 10" to "Cliente de prueba 19", and `q`, `status`, `month`, `internalCompany`, `clientCompany` and `page` are in the URL.
- [x] With "Mes de nacimiento" set to "Diciembre" and "Todas", the list shows exactly "Cliente de prueba 12", "24" and "36".
- [x] "Empresa cliente" set to "Sin empresa cliente" shows only clients whose `client_company_id` is null (clients 03, 06, 09, … that are multiples of 3).
- [x] A search with no matches shows "No hay resultados para «q»."; with no clients at all, the list shows the empty state with "Agregar cliente".
- [x] Creating a client with a name, a birth date, an internal company and no optional fields shows "Cliente guardado." and stores `email`, `phone`, `notes` and `client_company_id` as `null`.
- [x] A name of 101 characters shows "El nombre no puede pasar de 100 caracteres."; an empty name shows "Escribe el nombre completo."; in both cases the typed values are kept.
- [x] A birth date in the future shows "La fecha de nacimiento no puede ser posterior a hoy."; `2026-02-30` shows "La fecha de nacimiento no es válida."; a date before 1900 shows "La fecha de nacimiento debe ser de 1900 o después."
- [x] An email without `@` shows "El correo electrónico no es válido."; a phone with letters shows the phone message; 501-character notes show "Las notas no pueden pasar de 500 caracteres."
- [x] Choosing an inactive internal company (e.g. by a forged form post) shows "Elige una empresa interna activa." and nothing is saved.
- [x] The internal and client company selectors list only active companies.
- [x] Editing a client shows its current values; clearing the email, phone and notes stores `null`. `/clients/<unknown-uuid>/edit` and `/clients/abc/edit` show the not-found page.
- [x] "Desactivar" opens a dialog that names the client. Confirming sets `active = false`, shows "Cliente desactivado." and the row leaves the "Activas" list; "Cancelar" changes nothing.
- [x] "Reactivar" on an inactive client with both companies active sets `active = true` and shows "Cliente reactivado."
- [x] "Reactivar" on an inactive client whose internal company is inactive shows "No se puede reactivar: la empresa interna «Name» está inactiva. Reactívala primero." and changes nothing; the same holds for an inactive client company.
- [x] Deactivating an internal company with active clients is refused with "No se puede desactivar: tiene N clientes activos. Reasígnalos primero.", where N is the exact count; the company stays active.
- [x] Deactivating a client company with active clients is refused in the same way.
- [x] Deactivating a company whose clients are all inactive, or that has no clients, works as in spec 02 and spec 03.
- [x] The internal companies list still passes the search, filter and pagination criteria of spec 02, and the client companies list those of spec 03.
- [x] The side menu (desktop and mobile) has a "Clientes" link that opens `/clients`.
- [x] On a phone-width screen, the list shows stacked cards and the form has no horizontal scroll.
- [x] Every Server Action checks the session and validates input with Zod on the server.
- [x] `npm test` covers `clientSchema`, `parseMonth`, `isValidBirthDate`, `formatBirthDate` and `todayInMexico` with the cases in steps 3, 4 and 8.
- [x] Every created or changed module has a TSDoc header and every exported function, component, action, type, schema and domain function has a TSDoc comment (vendored `src/components/ui/` and generated `database.types.ts` excluded).
- [x] `docs/database.md`, `docs/architecture.md`, `docs/ui-ux.md`, `docs/roadmap.md` and their `docs/es/` copies are updated.

## Decisions

- **Yes:** the birth date is a full date (day, month and year), required. **No:** birth dates without a year, which need a schema change or a placeholder year; that is a Stage 5 decision ([product-spec.md §7](../docs/product-spec.md#7-open-questions-by-stage)). BR-04 and BR-05 need the year.
- **Yes:** email optional and validated when present (Zod `z.email()`), stored as typed after trimming. **No:** required email, which the spreadsheet may not have; **No:** lowercasing, which changes what the user typed.
- **Yes:** phone optional, up to 20 characters, digits and `+ - ( )` and spaces, stored without formatting. **No:** exactly 10 digits, which rejects valid numbers with a country code. **No:** free text, which allows inconsistent data.
- **Yes:** duplicate names and birth dates allowed, with no check. **No:** blocking them, which would refuse two real people with the same name. Duplicate detection can come later as a warning.
- **Yes:** list filters are internal company, client company, birth month and status, with status default Activas, as in the product spec and spec 02. **No:** filters by email or phone.
- **Yes:** search by full name only, as in spec 02 and spec 03. **No:** searching by email, phone or notes, which adds fields to the search for little value.
- **Yes:** the form selectors list only active companies, so a client cannot be assigned to a deactivated company by mistake. **No:** showing inactive companies with a marker, which invites that mistake.
- **Yes:** reactivating a client is refused when one of its companies is inactive, with a message to reactivate the company first. **No:** reactivating the client silently, which would leave an active client pointing to an inactive company. *(My decision; the product spec does not cover it.)*
- **Yes:** BR-12 refuses deactivation with a count, "tiene N clientes activos". **No:** a generic message, which gives no way to see what to fix. **No:** a list of the clients in the message, which would make a long text.
- **Yes:** BR-12 is checked in the actions with a count query, as spec 03 planned. **No:** a database trigger, which would hide the reason from the user.
- **Yes:** notes up to 500 characters, as in client companies, with no detail page; the edit page shows everything. **No:** 2000 characters or a read-only page, which add work without a use case yet.
- **Yes:** `birth_month` stored as a generated column, so the month filter is a plain `.eq()` through PostgREST. **No:** a Postgres function called with `rpc`, which adds a second query path to maintain. **No:** filtering in JavaScript, which breaks pagination and counts.
- **Yes:** `updated_at` maintained by a trigger, as [database.md](../docs/database.md#rules) says. This is the first table that uses it.
- **Yes:** the shared list controls get an optional `keep` prop, so the new filters survive a search or a page change. **No:** a second set of controls for clients, which would be the third copy ([spec 03](03-client-companies.md) decision).
- **Yes:** `src/lib/domain/` created now, for pure date logic with tests ([implementation-guidelines.md §3](../docs/implementation-guidelines.md#3-during-each-step)). **No:** putting date logic in the form or the action, which cannot be tested without the database.
- **Yes:** the lower bound for birth dates is 1900-01-01, enforced in the database and in Zod. **No:** a lower bound of 1920 or none. *(My choice; it is a plausible limit for a birthday system and easy to change in one migration and one function.)*
- **Yes:** gender options "Femenino", "Masculino", "Sin especificar", default "Sin especificar", as in the product spec and database. **No:** other options.
- **Yes:** the seed uses fake names "Cliente de prueba NN" and fake emails and phones. **No:** real client data, which the implementation guidelines forbid.

## Risks

| Risk | Mitigation |
|---|---|
| A company is deactivated while a client is being created for it (race) | The check runs in the action right before the update. The window is small; the database has no constraint here, so a rare case can slip through. Accepted for now; a database trigger can close it later if needed |
| `birth_month` generated column is rejected by the database if `extract` on `date` is not immutable | Step 1 runs `npm run db:reset` first; if it fails, the fallback is an expression index plus an RPC, and this spec is revised before continuing |
| Forged form posts select an inactive company | The action checks the company is active, not only the form |
| Phone and email rules differ between Zod and the database | The database checks are the same regular expression as Zod; the phone test in step 8 runs both |
| Moving the shared controls breaks the companies lists | Step 5 is its own step, with the spec 02 and spec 03 checks in the acceptance criteria |
| Missing grants make production fail with `permission denied` (as in spec 02) | Grants in the same migration; acceptance criterion checks them |

## What is **not** in this spec

- Birth dates without a year.
- Duplicate detection.
- A client detail page.
- Searching by email, phone or notes.
- Physical deletion from the app.
- Greetings, templates and summaries.
- Spreadsheet import.

Each one of those, if it lands, goes in its own spec.
