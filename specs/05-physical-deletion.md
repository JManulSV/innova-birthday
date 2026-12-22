# SPEC 05 — Physical deletion

> **Status:** Implemented
> **Depends on:** SPEC 02, SPEC 03, SPEC 04
> **Date:** 2026-12-21
> **Objective:** Let signed-in users permanently delete internal companies, client companies and clients, where deleting a company also deletes all of its clients after a confirmation that shows how many will be deleted.

## Why this spec exists

Stage 1 shipped with soft delete only ([BR-13](../docs/business-rules.md#br-13-soft-delete)): specs 02, 03 and 04 left physical deletion out on purpose. The team now wants a way to remove records for good (test data, mistakes, companies that no longer exist), while keeping deactivation as the normal action.

This spec changes two business rules: BR-12 stops blocking deletion (it still blocks deactivation), and BR-13 becomes "deactivate is the default, delete is the exception". It is inserted before Stage 2, so the planned spec numbers in the [roadmap](../docs/roadmap.md) move up by one.

## Scope

**In:**

- A **Eliminar** action in the row menu of the three lists (`/internal-companies`, `/client-companies`, `/clients`), for active and inactive rows.
- Deleting a client: a simple confirmation dialog that names the client.
- Deleting a company with no clients (active or inactive): the same simple dialog.
- Deleting a company with clients: a dialog that shows how many clients will be deleted, and a text field where the user types the company name to enable the button.
- An extra warning line in every delete dialog when the row is active, suggesting **Desactivar** instead.
- Deleting a company deletes its clients (active and inactive) and the company in one transaction, through a Postgres function per company type called with `rpc`.
- One migration with the two functions, `security invoker` (RLS applies), executable by `authenticated` only.
- Regenerated Supabase types (`npm run db:types`).
- Pure domain functions for the deletion texts and the typed confirmation, with tests.
- Updates to `business-rules.md` (BR-12, BR-13), `product-spec.md` (Stage 1), `database.md`, `ui-ux.md` and `roadmap.md`, with their `docs/es/` copies.

**Out of scope (for future specs):**

- What happens to `email_log` (send history) when a client is deleted. The table does not exist yet; spec 06 (manual send) decides it. Recorded as an open question in `database.md`.
- A delete button on the edit pages ("danger zone").
- Bulk deletion (selecting several rows).
- Undo, a trash bin, or an audit log of deletions.
- Roles or permissions: every signed-in user can delete, as every signed-in user can write today.
- Reassigning clients to another company before deleting.
- Deleting from the database console: the foreign keys keep blocking a plain `delete` of a company that has clients.

## Data model

No table or column changes. The foreign keys from `clients` to both company tables stay as they are (no `on delete cascade`).

### Migration `supabase/migrations/<timestamp>_company_deletion.sql`

The timestamp must be later than `20261211210000_clients.sql`.

```sql
-- Deletes an internal company and all of its clients in one transaction.
-- Returns the number of clients deleted, or null when the company does not exist.
create function public.delete_internal_company(p_id uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  deleted_clients integer;
begin
  delete from public.clients where internal_company_id = p_id;
  get diagnostics deleted_clients = row_count;
  delete from public.internal_companies where id = p_id;
  if not found then
    return null;
  end if;
  return deleted_clients;
end $$;

-- Same for client companies: deletes the clients whose client_company_id is p_id.
create function public.delete_client_company(p_id uuid) returns integer
  ... -- same body on client_companies / client_company_id

revoke execute on function public.delete_internal_company(uuid) from public, anon;
revoke execute on function public.delete_client_company(uuid) from public, anon;
grant execute on function public.delete_internal_company(uuid) to authenticated;
grant execute on function public.delete_client_company(uuid) to authenticated;
```

`security invoker` means the function runs with the caller's privileges, so the existing `delete` policies and grants on the three tables apply. A function body is one transaction: if any `delete` fails, nothing is deleted.

When the company does not exist, no client can point to it, so the first `delete` removes nothing and `null` comes back.

### Data access

`src/lib/db/clients.ts` adds:

```ts
removeClient(id): Promise<boolean>                    // true if a row was deleted
countClients({ internalCompanyId } | { clientCompanyId }): Promise<number>   // active and inactive
```

`src/lib/db/internal-companies.ts` and `src/lib/db/client-companies.ts` add:

```ts
removeInternalCompany(id): Promise<number | null>     // rpc delete_internal_company: deleted clients, or null if not found
removeClientCompany(id): Promise<number | null>       // rpc delete_client_company
```

The `remove…` names avoid clashing with the `delete…` Server Actions that import them.

### Domain functions

`src/lib/domain/company-deletion.ts`, pure, with `company-deletion.test.ts`:

```ts
needsTypedConfirmation(clientCount: number): boolean          // clientCount > 0
isConfirmationMatch(typed: string, name: string): boolean     // typed.trim() === name (case-sensitive)
deletionWarning(clientCount: number): string                  // dialog text, see Interface text
companyDeletedMessage(deletedClients: number): string         // toast, see Interface text
```

### Server Actions

All return `ActionResult` (`src/lib/action-result.ts`), call `requireUser()`, validate the id with `z.uuid()` and call `revalidatePath`.

| File | Action | Does |
|---|---|---|
| `clients/actions.ts` | `deleteClient(id)` | `removeClient`; not found → "No se encontró el cliente." Revalidates `/clients`. |
| `internal-companies/actions.ts` | `countInternalCompanyClients(id)` → `ActionResult<number>` | `countClients`, for the dialog. |
| `internal-companies/actions.ts` | `deleteInternalCompany(id, confirmName)` | Loads the company (not found → "No se encontró la empresa."). Counts its clients; if there are any and `isConfirmationMatch(confirmName, company.name)` is false, refuses with "Escribe el nombre exacto de la empresa para confirmar." Then `removeInternalCompany`. Revalidates `/internal-companies` and `/clients`. Returns the number of deleted clients. |
| `client-companies/actions.ts` | `countClientCompanyClients(id)`, `deleteClientCompany(id, confirmName)` | Same as the internal company ones. |

The name check in the action is a safeguard against forged posts and against a company that had no clients when the dialog opened but has some now. Once the name matches, the function deletes whatever clients the company has at that moment, even if the number changed after the dialog opened ([Decisions](#decisions)).

### Dialog behavior

- **Client:** opens straight away; confirm calls `deleteClient`.
- **Company:** on open, calls `count…Clients(id)`; while it loads, the text shows "Contando clientes…" and **Eliminar** is disabled. Then:
  - 0 clients: simple dialog, like the client one.
  - 1 or more: `deletionWarning(n)`, an input labeled "Escribe «Name» para confirmar", and **Eliminar** enabled only when `isConfirmationMatch` is true.
  - If counting fails: toast with "No se pudieron contar los clientes. Vuelve a intentarlo." and the dialog closes.
- In every dialog, if the row is active, an extra line (the "Is active" text in [Interface text](#interface-text-spanish)) appears before the buttons.
- **Eliminar** in the menu uses the destructive style and sits after a separator, at the end of the menu.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Row action | "Eliminar" |
| Client dialog | Title "¿Eliminar «Name»?"; text "Se eliminará permanentemente. Esta acción no se puede deshacer."; buttons "Cancelar", "Eliminar" |
| Company dialog, no clients | Title "¿Eliminar «Name»?"; text "Se eliminará permanentemente. Esta acción no se puede deshacer."; buttons "Cancelar", "Eliminar" |
| Company dialog, loading | "Contando clientes…" |
| Company dialog, with clients (`deletionWarning`) | "Se eliminarán permanentemente la empresa y sus N clientes (activos e inactivos). Esta acción no se puede deshacer." · for N = 1: "Se eliminarán permanentemente la empresa y su único cliente. Esta acción no se puede deshacer." |
| Confirmation input | Label "Escribe «Name» para confirmar" |
| Is active (client) | "Este cliente está activo. Si solo quieres ocultarlo, usa Desactivar." |
| Is active (company) | "Esta empresa está activa. Si solo quieres ocultarla, usa Desactivar." |
| Toasts | "Cliente eliminado." · `companyDeletedMessage`: "Empresa eliminada." (0 clients), "Empresa eliminada junto con 1 cliente.", "Empresa eliminada junto con N clientes." |
| Errors | "No se encontró el cliente." · "No se encontró la empresa." · "Escribe el nombre exacto de la empresa para confirmar." · "No se pudieron contar los clientes. Vuelve a intentarlo." |

### Resulting structure

```
supabase/
  migrations/<timestamp>_company_deletion.sql
src/
  app/(app)/
    clients/
      actions.ts                              + deleteClient
      _components/client-row-actions.tsx      + "Eliminar" and its dialog
    internal-companies/
      actions.ts                              + countInternalCompanyClients, deleteInternalCompany
      _components/internal-company-row-actions.tsx   + "Eliminar" and its dialog
    client-companies/
      actions.ts                              + countClientCompanyClients, deleteClientCompany
      _components/client-company-row-actions.tsx     + "Eliminar" and its dialog
    _components/
      delete-company-dialog.tsx               shared company delete dialog (both catalogs)
  lib/
    domain/
      company-deletion.ts, company-deletion.test.ts
    db/
      database.types.ts                       regenerated
      clients.ts                              + removeClient, countClients
      internal-companies.ts                   + removeInternalCompany
      client-companies.ts                     + removeClientCompany
```

`delete-company-dialog.tsx` receives the company name, whether it is active, and the two actions (count and delete), so both catalogs share one component.

## Implementation plan

1. **Migration and types.** Create `supabase/migrations/<timestamp>_company_deletion.sql` with both functions and the execute grants, then run `npm run db:types`. Check: `npm run db:reset` applies it; with the seed, `select public.delete_internal_company('<Empresa interna 01 id>')` as `authenticated` returns 20 and leaves 20 clients; calling it with an unknown UUID returns `null`; calling it with only the anon key is refused; a plain `delete from internal_companies` of a company with clients still fails with a foreign key error; `npm run typecheck` passes.
2. **Domain functions.** Create `src/lib/domain/company-deletion.ts` and its tests. The tests cover: `needsTypedConfirmation` for 0, 1 and 5; `isConfirmationMatch` with the exact name, surrounding spaces, different case and a partial name; `deletionWarning` for 1 and 5; `companyDeletedMessage` for 0, 1 and 5. Check: `npm test` passes.
3. **Data access.** Add `removeClient` and `countClients` to `src/lib/db/clients.ts`, `removeInternalCompany` to `internal-companies.ts` and `removeClientCompany` to `client-companies.ts`. Check: `npm run typecheck` and `npm run build` pass.
4. **Delete a client.** Add `deleteClient` to `clients/actions.ts` and the **Eliminar** item and dialog to `client-row-actions.tsx`, with the active-row warning. Check: in the browser, delete an inactive client (simple dialog, toast "Cliente eliminado.", the row is gone from "Todas"); open the dialog on an active client and see the warning; "Cancelar" changes nothing.
5. **Shared company dialog and internal companies.** Create `src/app/(app)/_components/delete-company-dialog.tsx`. Add `countInternalCompanyClients` and `deleteInternalCompany` to `internal-companies/actions.ts` and wire **Eliminar** in `internal-company-row-actions.tsx`. Check: in the browser, a company with no clients shows the simple dialog and is deleted; "Empresa interna 01" shows "Contando clientes…", then the count, keeps **Eliminar** disabled until the exact name is typed, and after confirming shows "Empresa eliminada junto con N clientes." and its clients are gone from `/clients`.
6. **Client companies.** Add `countClientCompanyClients` and `deleteClientCompany` to `client-companies/actions.ts` and wire **Eliminar** in `client-company-row-actions.tsx` with the shared dialog. Check: same checks as step 5 on a client company with clients and one without.
7. **Documentation.** Update each document below and its Spanish copy in `docs/es/`, bumping the version and adding a "Changes" line:
   - `docs/business-rules.md`: BR-12 blocks deactivation only; deletion of a company with clients deletes them after a typed confirmation. BR-13: deactivation is the default; physical deletion is available, permanent, and does not keep references.
   - `docs/product-spec.md` Stage 1: the soft delete line reflects the new BR-12 and BR-13.
   - `docs/database.md`: the two functions, their execute grants, the Rules and RLS lines that say "the app never deletes rows", and the open question on `email_log` for spec 06.
   - `docs/ui-ux.md` §3: the "Delete / deactivate" pattern (Eliminar after a separator, typed confirmation when a company has clients, the active-row warning).
   - `docs/roadmap.md`: `05-physical-deletion` added under Stage 1; later planned spec numbers move up by one (`06-templates-and-images`, `07-manual-send`, …).

   Check: `npm run format:check` passes and the Spanish copies match the English ones.

## Acceptance criteria

- [] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [x] `npm run db:reset` applies the new migration with no errors.
- [x] `delete_internal_company` and `delete_client_company` exist, are `security invoker`, and only `authenticated` can execute them; a call with only the anon key is refused.
- [x] A plain `delete` of a company that still has clients fails with a foreign key error (the foreign keys were not changed to cascade).
- [x] The row menu of the three lists shows "Eliminar" last, after a separator, in the destructive style, on active and inactive rows.
- [x] Deleting a client opens a dialog titled "¿Eliminar «Name»?". Confirming removes the row from the database, shows "Cliente eliminado." and the client no longer appears with "Todas". "Cancelar" changes nothing.
- [x] The delete dialog of an active client shows "Este cliente está activo. Si solo quieres ocultarlo, usa Desactivar."; the dialog of an inactive client does not.
- [x] The delete dialog of an active company shows "Esta empresa está activa. Si solo quieres ocultarla, usa Desactivar."; an inactive one does not.
- [x] Deleting a company with no clients (active or inactive) uses the simple dialog with no text field, and shows "Empresa eliminada."
- [x] Deleting a company with clients shows "Contando clientes…" with "Eliminar" disabled, then "Se eliminarán permanentemente la empresa y sus N clientes (activos e inactivos)…", where N counts active and inactive clients.
- [x] In that dialog, "Eliminar" stays disabled while the text field is empty, has a partial name or a different case, and is enabled with the exact name (surrounding spaces ignored).
- [x] Confirming deletes the company and all of its clients, and shows "Empresa eliminada junto con N clientes." (or "…con 1 cliente.").
- [x] With the seed, deleting "Empresa interna 01" removes it and its 20 clients; `/clients` with "Todas" then shows 20 clients.
- [x] Deleting a client company with clients removes it and exactly the clients whose `client_company_id` was its id; other clients are unchanged.
- [x] Calling `deleteInternalCompany` (or `deleteClientCompany`) for a company with clients and a wrong `confirmName` returns "Escribe el nombre exacto de la empresa para confirmar." and deletes nothing.
- [x] Deleting an id that no longer exists returns "No se encontró el cliente." or "No se encontró la empresa." as a toast, with no crash.
- [x] After deleting a company, `/clients` shows the change without a manual reload (both paths are revalidated).
- [x] Deactivating a company with active clients is still refused with the BR-12 message, as in spec 04.
- [x] Every new Server Action checks the session and validates the id with Zod on the server.
- [x] `npm test` covers `needsTypedConfirmation`, `isConfirmationMatch`, `deletionWarning` and `companyDeletedMessage` with the cases in step 2.
- [x] Every created or changed module has a TSDoc header and every exported function, component, action and domain function has a TSDoc comment (vendored `src/components/ui/` and generated `database.types.ts` excluded).
- [x] `docs/business-rules.md`, `docs/product-spec.md`, `docs/database.md`, `docs/ui-ux.md`, `docs/roadmap.md` and their `docs/es/` copies are updated.

## Decisions

- **Yes:** physical deletion alongside deactivation. Deactivate stays the normal action; delete is the exception for records that should not exist. **No:** replacing deactivation, which would remove the Activas / Inactivas filter's meaning and break BR-12.
- **Yes:** "Eliminar" on active and inactive rows, with a warning line in the dialog when the row is active. **No:** only on inactive rows (deactivate first), which is safer but adds a step the team did not want.
- **Yes:** deleting a company deletes its clients (active and inactive), after showing the count. **No:** refusing while it has clients, which forces deleting clients one by one. **No:** for client companies, unlinking the clients (`client_company_id = null`) instead of deleting them; the team chose the same behavior for both company types.
- **Yes:** typing the company name when it has clients; a simple dialog for clients and for companies with no clients. **No:** typing the name for everything, which is friction where the damage is one row.
- **Yes:** the cascade runs in a Postgres function (`rpc`), `security invoker`, in one transaction. **No:** two separate PostgREST calls, which can leave clients deleted and the company in place if the second fails. **No:** `on delete cascade` on the foreign keys, which would let any `delete` (console, future code) remove clients silently.
- **Yes:** if the number of clients changed between opening the dialog and confirming, the function deletes whatever clients the company has at that moment. **No:** refusing and asking to retry, which the team considered unnecessary for an internal tool with few users.
- **Yes:** the action still requires the matching name whenever the company has clients at confirm time, even if the dialog had shown none. This covers forged posts and a company that got its first client after the dialog opened. *(My decision; it is the only case where the user would delete clients without having seen any warning.)*
- **Yes:** the count is fetched when the dialog opens, through a Server Action. **No:** adding a client count column to the company lists, which changes two list queries for a value only the dialog needs.
- **Yes:** the confirmation match is exact and case-sensitive, ignoring surrounding spaces. **No:** case-insensitive matching, which weakens the "read what you are deleting" intent.
- **Yes:** the `email_log` question is deferred to spec 06, recorded as an open question in `database.md`. Today no table references clients except through the company foreign keys.
- **Yes:** one shared `delete-company-dialog.tsx` for both catalogs. **No:** two copies of the same dialog.
- **Yes:** "Eliminar" only in the row menu. **No:** a "danger zone" on the edit pages, which adds a second entry point with no extra value now.

## Risks

| Risk | Mitigation |
|---|---|
| A user deletes a company and loses many clients by mistake | Count shown in the dialog, typed name required, active-row warning, and "Desactivar" suggested. There is no undo; this is accepted and stated in the dialog |
| Stage 3 adds `email_log` with a foreign key to `clients`, and deleting a client with history starts failing | Open question recorded in `database.md`; spec 06 must decide (block, cascade or `set null`) before it adds the table |
| The functions run with elevated privileges by mistake | `security invoker` and `set search_path = ''`; acceptance criterion checks anon cannot execute them |
| Supabase grants `execute` on new functions to `public` by default | The migration revokes it from `public` and `anon` explicitly |
| The count changes between opening the dialog and confirming | Accepted by decision; the action still requires the typed name if the company now has any clients |

## What is **not** in this spec

- Send history (`email_log`) behavior on deletion.
- A delete button on edit pages.
- Bulk deletion.
- Undo, trash bin or audit log.
- Roles or permissions.
- Reassigning clients before deleting.

Each one of those, if it lands, goes in its own spec.
