# SPEC 06 — Greeting templates

> **Status:** Implemented
> **Depends on:** SPEC 02, SPEC 05
> **Date:** 2026-12-22
> **Objective:** Let signed-in users manage the greeting templates of each internal company (upload a background, edit, deactivate, reactivate and delete), with at most one active template per company and audience.

## Why this spec exists

It opens Stage 2 ([roadmap](../docs/roadmap.md)). The roadmap planned one spec, `06-templates-and-images`. This spec splits it: the template catalog goes here, and generating the image with the client's name and birthday goes in `07-greeting-images`. The catalog can be built and used without choosing the font or the text position.

It is also the first spec that stores files, so it introduces Supabase Storage. And it changes [spec 05](05-physical-deletion.md): deleting an internal company now deletes its templates too.

## Scope

**In:**

- One migration with the `audience` enum, the `templates` table (RLS, policies, grants), the private Storage bucket `template-backgrounds` with its policies, and two functions that replace the active template in one transaction.
- A second migration that changes `delete_internal_company` so it also deletes the company's templates.
- Regenerated Supabase types (`npm run db:types`).
- The **Plantillas** section at `/templates`, with a list, a "new" page and an "edit" page, and its link in the side menu.
- On the list: search by name, status filter, filters by internal company and audience, pagination of 25, a thumbnail of the background, and the row actions **Editar**, **Desactivar** or **Reactivar**, and **Eliminar**.
- Create: name, internal company, audience and background (all required). The new template is active.
- Edit: name and background only. The internal company and the audience are shown but cannot be changed.
- Backgrounds: PNG or JPG, exactly 1700×1100 pixels, 4 MB at most, checked on the server from the file's bytes.
- Creating or reactivating a template when another one is active for the same company and audience: a dialog names the active one and, on confirm, it is deactivated and replaced.
- Physical deletion of a template and its file, with a simple confirmation.
- The company delete dialog counts templates as well as clients, and asks for the typed name when there is any of either.
- Updates to the global documents that this spec changes, with their `docs/es/` copies.

**Out of scope (for future specs):**

- The `config` column: position, size, color and font of the two texts written on the background, the client's full name and the birthday (`07-greeting-images`). The birthday shows day and month only ("9 DE DICIEMBRE"), never the year.
- Generating the greeting image, its preview with sample data, long names and the font choice (`07-greeting-images`).
- The format of the generated greeting (`07-greeting-images`): high-quality JPG is preferred, because it is lighter for email and WhatsApp. `next/og` produces PNG, so spec 07 must decide how to convert it.
- Selecting the template for a client ([BR-06](../docs/business-rules.md#br-06-template-selection), `07-greeting-images`).
- Resizing, cropping or converting uploaded images.
- Changing the company or the audience of an existing template, or copying a template to another company.
- Keeping earlier backgrounds of a template after they are replaced.
- A job that cleans orphaned files in Storage.
- Templates in `supabase/seed.sql`: they need real files in Storage, so they are created from the screen.

## Data model

### Migration `supabase/migrations/<timestamp>_templates.sql`

The timestamp must be later than `20261221120000_company_deletion.sql`.

```sql
create type audience as enum ('female','male','universal');

create table templates (
  id uuid primary key default gen_random_uuid(),
  internal_company_id uuid not null references internal_companies(id),
  name text not null check (char_length(name) between 1 and 100),
  audience audience not null,
  background_path text not null unique,      -- object name in the template-backgrounds bucket
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index templates_active_uniq
  on templates (internal_company_id, audience) where active;

-- RLS, the four policies for authenticated, the grants, and none for anon:
-- same as the clients table (spec 04).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('template-backgrounds', 'template-backgrounds', false, 4194304,
        array['image/png','image/jpeg']);
-- Policies on storage.objects for authenticated: select, insert and delete,
-- each limited to bucket_id = 'template-backgrounds'. No update, none for anon.
```

Differences from the target schema in [database.md](../docs/database.md): `config` is added by spec 07; `width` and `height` are dropped, because every background is 1700×1100; `created_at`, the name length check and the unique `background_path` are new.

Two functions in the same migration, `security invoker` with `search_path = ''`, executable by `authenticated` only (as in spec 05):

```sql
-- Inserts an active template. When p_replace_id is given, that template is
-- deactivated first, if it belongs to the same company and audience.
create_template(p_internal_company_id uuid, p_name text, p_audience public.audience,
                p_background_path text, p_replace_id uuid default null) returns uuid

-- Activates a template, deactivating p_replace_id first under the same condition.
-- Returns false when p_id does not exist.
activate_template(p_id uuid, p_replace_id uuid default null) returns boolean
```

If a template other than `p_replace_id` is active, `templates_active_uniq` rejects the write (error `23505`) and nothing changes.

### Migration `supabase/migrations/<timestamp>_company_deletion_templates.sql`

The return type changes, so the function is dropped and created again, and its execute grants are applied again:

```sql
drop function public.delete_internal_company(uuid);
create function public.delete_internal_company(p_id uuid)
returns table (deleted_clients integer, background_paths text[])
```

In one transaction it deletes the clients, the templates (collecting their `background_path`) and the company. It returns one row, or no rows when the company does not exist. `delete_client_company` does not change.

### Files in Storage

- The object name is a new UUID with no extension, stored in `background_path`. The content type is saved with the object.
- An object is never overwritten: a new background is always a new object. This makes its URL safe to cache.
- **Upload first, then write the row.** If the row cannot be written, the new object is removed.
- **Write the row first, then remove the old object.** This applies to editing the background, deleting a template and deleting a company. If the removal fails, the error is logged and the user still sees success: the leftover file is not reachable from the app.

`GET /templates/backgrounds/[path]` serves a background. It checks the session with `getUser()` (401 without one), validates `path` with `z.uuid()` (404), downloads the object with the session client (404 if missing) and responds with its content type and `Cache-Control: private, max-age=31536000, immutable`. Thumbnails use `next/image` with `unoptimized` and lazy loading.

### Domain functions

Pure, in `src/lib/domain/`, with tests:

```ts
// template-background.ts
const BACKGROUND_WIDTH = 1700;                   // pixels
const BACKGROUND_HEIGHT = 1100;
const MAX_BACKGROUND_BYTES = 4 * 1024 * 1024;
type BackgroundType = "image/png" | "image/jpeg";
readImageInfo(bytes: Uint8Array): { type: BackgroundType; width: number; height: number } | null
checkBackground(bytes: Uint8Array):
  | { ok: true; type: BackgroundType }
  | { ok: false; error: string }                 // message in Interface text

// template-audience.ts
audienceLabel(audience: Audience): string        // "Mujer" | "Hombre" | "Universal"

// company-deletion.ts (changed)
type CompanyContents = { clients: number; templates: number };
needsTypedConfirmation(contents: CompanyContents): boolean   // clients + templates > 0
deletionWarning(contents: CompanyContents): string
companyDeletedMessage(deleted: CompanyContents): string
```

`readImageInfo` reads the PNG `IHDR` chunk or the JPEG `SOF` segment. It returns `null` for any other content, whatever the file name or declared type says. No dependency is added.

`src/lib/list-params.ts` adds `parseAudience(raw): Audience | undefined`; anything that is not one of the three values means all audiences.

### Data access

`src/lib/db/templates.ts` (server-only, session client):

```ts
listTemplates({ q, status, internalCompany, audience, page }): Promise<TemplateList>
getTemplate(id): Promise<TemplateRow | null>                    // with internal_company { name, active }
findActiveTemplate(internalCompanyId, audience): Promise<{ id: string; name: string } | null>
insertTemplate(input, replaceId?): Promise<{ ok: true } | { ok: false; reason: "conflict" }>
updateTemplate(id, { name, background_path? }): Promise<boolean>   // false when not found
activateTemplate(id, replaceId?): Promise<{ ok: true } | { ok: false; reason: "conflict" | "not-found" }>
deactivateTemplate(id): Promise<void>
removeTemplate(id): Promise<string | null>                      // its background_path, or null when not found
countTemplates(internalCompanyId): Promise<number>              // active and inactive
```

`src/lib/db/template-backgrounds.ts` (server-only):

```ts
uploadBackground(bytes, type): Promise<string>                  // the new path
downloadBackground(path): Promise<Blob | null>
removeBackgrounds(paths: string[]): Promise<void>               // logs a failure, never throws
```

`removeInternalCompany(id)` in `internal-companies.ts` now returns `{ deletedClients: number; backgroundPaths: string[] } | null`.

### Server Actions

All call `requireUser()`, validate ids with `z.uuid()` and revalidate `/templates`.

| File | Action | Does |
|---|---|---|
| `templates/actions.ts` | `createTemplate(formData)` | Validates the fields, the background and that the company is active. Checks for a conflict before uploading. Uploads, then inserts. |
| `templates/actions.ts` | `updateTemplate(id, formData)` | Validates the name and, if a file was chosen, the background. Ignores any company or audience sent. |
| `templates/actions.ts` | `deactivateTemplate(id)` | Sets `active = false`. |
| `templates/actions.ts` | `reactivateTemplate(id, replaceId?)` | Refuses if the company is inactive. Then activates, or returns the conflict. |
| `templates/actions.ts` | `deleteTemplate(id)` | Deletes the row, then its file. |
| `internal-companies/actions.ts` | `countInternalCompanyContents(id)` | Replaces `countInternalCompanyClients`; returns `CompanyContents`. |
| `internal-companies/actions.ts` | `deleteInternalCompany(id, confirmName)` | Uses `CompanyContents` for the name check and the result, removes the background files, and also revalidates `/templates`. |
| `client-companies/actions.ts` | `countClientCompanyContents(id)`, `deleteClientCompany(id, confirmName)` | Same shape, always with `templates: 0`. |

```ts
type TemplateConflict = { id: string; name: string };   // the active template to replace

type TemplateFormResult =
  | { ok: true }
  | { ok: false; conflict: TemplateConflict }
  | { ok: false; error?: string;
      fieldErrors?: Partial<Record<"name" | "internalCompanyId" | "audience" | "background", string>> };
```

`reactivateTemplate` returns `{ ok: true }`, `{ ok: false; conflict }` or `{ ok: false; error }`.

**Conflict rule.** The dialog confirms the replacement of one specific template, so the second call sends its id (`replaceId`). If the active template is no longer that one, the action returns the new conflict and the dialog shows the new name. If there is no active template any more, the write goes ahead.

### Form behavior

- The form is submitted from `onSubmit` with its `FormData`, not with the form's `action` prop: React resets a form after an `action`, and a file input cannot be filled again from code. This way the chosen file survives a validation error and the replace dialog.
- The browser checks the file's size and type before sending. The server repeats every check and adds the dimensions.
- `next.config.ts` sets `experimental.serverActions.bodySizeLimit` to `"4.2mb"`: the default is 1 MB, and the 4 MB file needs room for the rest of the form.
- The edit form shows the current background. Leaving the file empty keeps it.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Menu and page titles | "Plantillas", "Nueva plantilla", "Editar plantilla" |
| List | "Agregar", "Buscar por nombre", "Buscar", "Activas", "Inactivas", "Todas"; badges "Activa", "Inactiva" |
| Filters | "Empresa interna" ("Todas las empresas"), "Audiencia" ("Todas las audiencias", "Mujer", "Hombre", "Universal"); button "Filtrar" |
| Columns | "Fondo", "Nombre", "Empresa interna", "Audiencia", "Estado" |
| Empty state / no results | "No hay plantillas." + "Agregar plantilla" / "No hay resultados." |
| Form | "Nombre", "Empresa interna", "Audiencia", "Fondo"; help "PNG o JPG de 1700 × 1100 píxeles, máximo 4 MB. Sin el nombre ni la fecha del cliente."; on edit, "Fondo actual" and "Cambiar fondo (opcional)"; buttons "Guardar", "Cancelar" |
| Field errors | "Escribe el nombre." · "El nombre no puede pasar de 100 caracteres." · "Elige la empresa interna." · "Elige una empresa interna activa." · "Elige la audiencia." · "Elige la imagen de fondo." |
| Background errors | "El fondo debe ser una imagen PNG o JPG." · "El fondo no puede pesar más de 4 MB." · "El fondo debe medir 1700 × 1100 píxeles; esta imagen mide W × H." |
| Replace dialog | Title "¿Reemplazar la plantilla activa?"; text "«Name» ya está activa para Company y audiencia Audience. Si continúas, se desactivará."; buttons "Cancelar", "Reemplazar" |
| Deactivate dialog | Title "¿Desactivar «Name»?"; text "La empresa se quedará sin plantilla activa para esta audiencia. Puedes reactivarla después."; buttons "Cancelar", "Desactivar" |
| Delete dialog | Title "¿Eliminar «Name»?"; text "Se eliminará permanentemente junto con su fondo. Esta acción no se puede deshacer."; if active, also "Esta plantilla está activa. Si solo quieres dejar de usarla, usa Desactivar."; buttons "Cancelar", "Eliminar" |
| Reactivation refused | "No se puede reactivar: la empresa interna «Name» está inactiva. Reactívala primero." |
| Toasts | "Plantilla guardada." · "Plantilla desactivada." · "Plantilla reactivada." · "Plantilla eliminada." |
| Errors | "No se encontró la plantilla." · "No se pudo subir el fondo. Vuelve a intentarlo." |
| Company dialog, counting (replaces the spec 05 texts) | "Contando registros…" · "No se pudieron contar los registros. Vuelve a intentarlo." |

`deletionWarning` keeps the spec 05 texts when there are only clients. The new cases, all followed by "Esta acción no se puede deshacer.":

| Contents | Text |
|---|---|
| 1 template | "Se eliminarán permanentemente la empresa y su única plantilla." |
| T templates | "Se eliminarán permanentemente la empresa y sus T plantillas (activas e inactivas)." |
| Clients and templates | "Se eliminarán permanentemente la empresa, C clientes y T plantillas (activos e inactivos)." ("1 cliente" and "1 plantilla" in singular) |

`companyDeletedMessage` lists what was deleted: "Empresa eliminada.", "Empresa eliminada junto con 2 plantillas.", "Empresa eliminada junto con 20 clientes y 1 plantilla."

### Resulting structure

```
next.config.ts                              + serverActions.bodySizeLimit
supabase/migrations/
  <timestamp>_templates.sql
  <timestamp>_company_deletion_templates.sql
src/
  app/(app)/
    layout.tsx                              + "Plantillas" menu link
    _components/delete-company-dialog.tsx   counts clients and templates
    internal-companies/                     actions.ts and row actions: CompanyContents
    client-companies/                       actions.ts and row actions: CompanyContents
    templates/
      page.tsx, loading.tsx, actions.ts, schema.ts, schema.test.ts
      new/page.tsx
      [id]/edit/page.tsx
      backgrounds/[path]/route.ts
      _components/
        template-filters.tsx, template-table.tsx, template-form.tsx,
        template-row-actions.tsx, replace-template-dialog.tsx
  lib/
    list-params.ts, list-params.test.ts     + parseAudience
    domain/
      template-background.ts, template-background.test.ts
      template-audience.ts, template-audience.test.ts
      company-deletion.ts, company-deletion.test.ts   changed
    db/
      database.types.ts                     regenerated
      templates.ts, template-backgrounds.ts
      internal-companies.ts                 removeInternalCompany changed
```

## Implementation plan

1. **Templates migration and types.** Create `<timestamp>_templates.sql` with the enum, table, index, RLS, grants, bucket, Storage policies and the two functions. Run `npm run db:types`. Check: `npm run db:reset` applies it; a second active template for the same company and audience is rejected; `create_template` with `p_replace_id` leaves only the new one active; anon can neither read the table, run the functions nor read the bucket.
2. **Domain functions and list parameter.** Create `template-background.ts` and `template-audience.ts`, and add `parseAudience`, with tests. The background tests build small byte arrays in code: a PNG and a JPEG of 1700×1100, each with another size, a GIF, a truncated file, an empty file and one over 4 MB. Check: `npm test` passes.
3. **Data access.** Create `src/lib/db/templates.ts` and `src/lib/db/template-backgrounds.ts`. Check: `npm run typecheck` and `npm run build` pass.
4. **Company deletion with templates.** Create `<timestamp>_company_deletion_templates.sql` and regenerate the types. Update `company-deletion.ts` and its tests, `removeInternalCompany`, the actions and row actions of both catalogs, and the shared dialog. Check: with a template row inserted by SQL for a company with no clients, the dialog shows "su única plantilla", asks for the name and deletes both; deleting a company with only clients and deleting a client company work as in spec 05.
5. **List page.** Create the background route handler, `/templates` with its filters, table, cards, empty states and skeleton, and the menu link. Check: with no templates the empty state shows; the filters are in the URL; the background route returns 401 without a session and 404 for an unknown path.
6. **Create.** Set `bodySizeLimit`. Create `schema.ts` with its tests, `createTemplate`, the "new" page, `template-form.tsx` and `replace-template-dialog.tsx`. Check: in the browser, create a template with a real background and see its thumbnail; try a wrong size, a renamed text file and a file over 4 MB; create a second one for the same company and audience, cancel once and confirm once.
7. **Edit.** Add `updateTemplate` and the edit page. Check: change only the name (same background); change the background (new thumbnail, and the old object is gone from the bucket); an unknown id shows the not-found page.
8. **Deactivate, reactivate and delete.** Add the three actions and `template-row-actions.tsx`. Check: each action in the browser, including a reactivation that replaces the active template and one refused because the company is inactive; after deleting, the object is gone from the bucket.
9. **Documentation.** Update each document and its `docs/es/` copy, bumping the version and adding a "Changes" line:
   - `docs/product-spec.md`: Stage 2 (what is decided here), and the §7 question on designs, now answered: the backgrounds come from Canva at a standard 1700×1100 pixels, exported without the name or the date. The font question stays open for spec 07, noting that it will be a Google Fonts typeface similar to the one used in Canva (the sample looks like Montserrat). Stage 2 also records that the greeting shows the full name and the birthday (day and month, no year).
   - `docs/business-rules.md`: new BR-14 (one active template per company and audience; activating another one replaces it after a confirmation); BR-13 covers templates.
   - `docs/database.md`: `templates`, the bucket and its policies, the functions, the new result of `delete_internal_company`, and the open question that names `07-manual-send`.
   - `docs/architecture.md`: §3 folders, and Storage with the upload and removal order.
   - `docs/ui-ux.md` §3: file upload, thumbnails in lists and the replace dialog; the delete pattern counts templates.
   - `docs/roadmap.md`: Stage 2 has `06-templates` and `07-greeting-images`; the later planned specs move up by one (`08-manual-send`, `09-summaries-history-settings`, `10-holidays`, `11-daily-greeting`, `12-import`); the status of `04-clients` is corrected to `Implemented`.

   Check: the Spanish copies match the English ones, and no document points to an old planned number.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [ ] `npm run db:reset` applies both migrations with no errors.
- [x] With only the anon key, `templates` cannot be read or written, the bucket cannot be read or written, and `create_template`, `activate_template` and `delete_internal_company` cannot be executed.
- [x] The database rejects a second active template for the same internal company and audience, and accepts any number of inactive ones.
- [x] The side menu (desktop and mobile) has a "Plantillas" link that opens `/templates`.
- [x] The list shows only active templates by default, sorted by name, with the thumbnail, name, internal company, audience and status.
- [x] `q`, `status`, `internalCompany`, `audience` and `page` are in the URL, and each one survives changing the others, except `page`, which goes back to 1.
- [x] Creating a template with a valid PNG or JPG shows "Plantilla guardada." and the template appears active in the list with its thumbnail.
- [x] A 1080×1350 image is refused with "El fondo debe medir 1700 × 1100 píxeles; esta imagen mide 1080 × 1350."
- [x] A text file renamed to `.png` is refused with "El fondo debe ser una imagen PNG o JPG.", and a file over 4 MB with "El fondo no puede pesar más de 4 MB."
- [ ] A valid background of 3.9 MB or more is accepted, locally and in the Vercel preview.
- [x] After a validation error, the typed values and the chosen file are kept.
- [x] The company selector lists only active internal companies; a forged post with an inactive one shows "Elige una empresa interna activa." and saves nothing.
- [x] Creating a template when one is active for that company and audience opens the replace dialog with its name. "Cancelar" saves nothing and keeps the form; "Reemplazar" leaves the new one active and the other inactive.
- [x] If the active template changed while the dialog was open, confirming does not replace it: the dialog shows the new name.
- [x] Editing changes the name without uploading a file. The company and the audience are not editable, and a forged post does not change them.
- [x] Changing the background shows the new image in the list and removes the old object from the bucket.
- [x] `/templates/<unknown-uuid>/edit` and `/templates/abc/edit` show the not-found page.
- [x] "Desactivar" asks for confirmation and shows "Plantilla desactivada."
- [x] "Reactivar" with no active template for that company and audience shows "Plantilla reactivada." with no dialog; with one, it opens the replace dialog.
- [x] Reactivating a template whose internal company is inactive is refused with the message in Interface text.
- [x] "Eliminar" removes the row and its object from the bucket and shows "Plantilla eliminada."; on an active template the dialog suggests Desactivar.
- [x] Deleting an internal company with templates and no clients shows the number of templates and requires the exact name.
- [x] Deleting an internal company with clients and templates shows both numbers, removes all of them and the background objects, and the toast shows both numbers.
- [x] Deleting an internal company with no clients or templates still uses the simple dialog, and deleting a client company behaves as in spec 05.
- [x] `GET /templates/backgrounds/<path>` returns 401 without a session, 404 for an unknown or invalid path, and the image with a private, immutable cache header otherwise.
- [x] On a phone-width screen the list shows stacked cards and the form has no horizontal scroll.
- [x] Every new Server Action checks the session and validates its input on the server.
- [x] `npm test` covers `readImageInfo`, `checkBackground`, `audienceLabel`, `parseAudience`, the template schema and the three changed functions in `company-deletion.ts`.
- [x] Every created or changed module and exported symbol has its TSDoc comment (vendored `src/components/ui/` and `database.types.ts` excluded).
- [x] The documents in step 9 and their `docs/es/` copies are updated.

## Decisions

Items marked *(my decision)* were not asked during the definition and should be checked when reviewing this spec.

- **Yes:** split Stage 2 into the catalog (this spec) and image generation (spec 07). **No:** one spec, which mixes files, screens and rendering, and depends on the font.
- **Yes:** users upload the backgrounds from a screen. **No:** loading them by migration or script, which makes every design change depend on a developer.
- **Yes:** `config` is added in spec 07, next to the image it affects. **No:** asking for position, size and color now, with no real preview to check them.
- **Yes:** PNG or JPG of exactly 1700×1100 and up to 4 MB, so the texts always land in the same place. The greetings are sent by email and WhatsApp, not printed, and this size keeps the 17:11 proportion of the sample design with lighter files; designs with another size are resized in Canva before uploading. **No:** 2550×1650, the size of the sample, which only helps for printing and makes heavier attachments. **No:** 1080×1080, the size first assumed. **No:** accepting any size and adjusting it in the system, which would crop or distort the design and adds image processing. **No:** PNG only, which makes heavier files.
- **Yes:** replacing the active template after a confirmation. **No:** refusing and asking the user to deactivate the other one first, which adds steps.
- **Yes:** the replacement runs in a Postgres function. **No:** two separate calls, which can leave the company with no active template if the second one fails.
- **Yes:** the confirmation applies to one specific template (`replaceId`). **No:** a plain "replace whatever is active" flag, which could deactivate a template the user never saw. *(my decision)*
- **Yes:** only the name and the background can be edited. **No:** editing the company or audience, which would also need the replace flow; creating another template covers it.
- **Yes:** templates can be deactivated and physically deleted, as clients can.
- **Yes:** deleting an internal company deletes its templates and files. **No:** blocking the deletion until they are removed one by one.
- **Yes:** typing the company name when it has clients or templates. **No:** the simple dialog when there are only templates, because the uploaded designs are lost too.
- **Yes:** a table with thumbnails, like the other lists. **No:** a card gallery, which is a new list pattern.
- **Yes:** a company with active templates can be deactivated, and its templates do not change. BR-12 already guarantees it has no active clients, so they are not used. *(my decision)*
- **Yes:** reactivating a template of an inactive company is refused, as with clients in spec 04. *(my decision)*
- **Yes:** two templates can have the same name; the company and the audience tell them apart. *(my decision)*
- **Yes:** a private bucket, served by a route that checks the session, with a stable URL the browser can cache. **No:** a public bucket. **No:** signed URLs, which change on every visit, so each thumbnail would be downloaded again. *(my decision)*
- **Yes:** no `width` and `height` columns, since the size is fixed. If another size is needed, a migration adds them. *(my decision)*
- **Yes:** reading the dimensions with a small pure function. **No:** an image library only for this check. *(my decision)*
- **Yes:** uploading through a Server Action. **No:** uploading from the browser straight to Storage, which skips the server check of the content. *(my decision)*

## Risks

| Risk | Mitigation |
|---|---|
| Vercel limits the request body of a function (4.5 MB as far as we know), close to our maximum | 4 MB file limit and `4.2mb` for the whole request; step 6 checks the current Vercel limit, and an acceptance criterion tries a 3.9 MB file in the preview |
| A file removal fails and leaves an orphan in the bucket | The row is the source of truth; the failure is logged; the leftover is not reachable from the app |
| The migration that changes `delete_internal_company` reaches production before the new code, or after it | Deploy both together; in between, deleting an internal company can fail or show a wrong count, and nothing else is affected |
| Thumbnails load the full image (up to 4 MB each) | Lazy loading and a one-year private cache; few templates are expected (up to 3 active per company) |
| Designs exported from Canva come in different sizes | The form states the required size, and the error shows the size of the chosen image |
| A background is uploaded with the name or date placeholders still in it | The form help says to export it without them; the thumbnail and the edit page show the image, and it can be replaced |
| A valid background does not render well in spec 07 (e.g. a CMYK JPG) | Spec 07 starts by validating a real template; backgrounds can be replaced from the edit page |

## What is **not** in this spec

- Position, size, color and font of the name and the birthday.
- Greeting image generation and preview.
- Template selection for a client.
- Resizing or converting images.
- Changing the company or audience of a template.
- Background history or cleanup of orphaned files.

Each one of those, if it lands, goes in its own spec.
