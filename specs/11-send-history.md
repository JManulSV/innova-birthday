# SPEC 11 — Send history

> **Status:** Approved
> **Depends on:** SPEC 04, SPEC 08, SPEC 09, SPEC 10
> **Date:** 2026-12-30
> **Objective:** Show signed-in users a read-only Historial screen with every email attempt, its result and the cause of each failure in Spanish.

## Why this spec exists

It closes Stage 4 ([roadmap](../docs/roadmap.md)). The send log has existed since spec 09, but today a failed summary can only be seen in Supabase or in Vercel.

**Resend errors**, checked in its [error reference](https://resend.com/docs/api-reference/errors) and in the installed SDK on 2026-12-30:

- `validation_error` covers different causes: an invalid key, a recipient that the test sender does not allow, and wrong fields. The name alone is not enough, so the message is read too.
- When the SDK cannot reach Resend, it returns `application_error` with the message "Unable to fetch data. The request could not be resolved."

## Scope

**In:**

- A **Historial** screen at `/history`, with one row per attempt in `email_log`, newest first, 25 rows per page.
- A search by client name, and two filters: result and email type.
- The cause of each failed attempt, in Spanish.
- A link per row: a greeting opens the greeting page of that client and year, and a summary opens Cumpleaños on its week or month.
- "Historial" in the side menu, between Plantillas and Ajustes.
- Fake log rows in the local seed.
- Updates to the global documents that this spec changes, with their `docs/es/` copies.

**Out of scope (for future specs):**

- A filter by send date or month.
- Grouping the attempts of one greeting or summary.
- Sending again from this screen.
- Deleting or exporting the history.
- Attempts that never reached Resend (no template, no recipient, no API key). They write no row (specs 09 and 10).
- Whether an email was delivered, opened or bounced.
- The daily greeting in the type filter. `13-daily-greeting` adds it.

## Data model

This feature changes no table, index, policy or privilege. It reads `email_log` (specs 09 and 10) as the signed-in user, who already has `select`.

### Seed

`supabase/seed.sql` gets 30 fake rows in `email_log`, enough for two pages. They use the test clients, `destinatario@example.com` and dates before December 2026. They include:

- `manual`, `weekly` and `monthly` rows, `sent` and `failed`.
- One failed row for each cause of the table in "Cause of a failure", and one with an unknown error.
- A birthday with a failed attempt followed by a successful one.

### URL parameters

| Parameter | Values | Anything else |
|---|---|---|
| `q` | Text of the client name | No search |
| `result` | `sent`, `failed` | All |
| `type` | `manual`, `weekly`, `monthly` | All |
| `page` | Positive whole number | 1; past the end, the last page |

`src/lib/list-params.ts` gets `parseSendResult` and `parseEmailType`, with tests.

The search and the filters combine. Summaries have no client, so a search by name never returns them.

### Domain functions

Pure, in `src/lib/domain/`, with tests:

```ts
// send-error.ts
sendErrorMessage(error: string | null): string

// history-entry.ts
type HistoryRow = {
  id: string;
  type: "manual" | "daily" | "weekly" | "monthly";
  status: "sent" | "failed";
  clientId: string | null; clientName: string | null;
  targetDate: string | null; periodStart: string | null;
  recipient: string; error: string | null; sentAt: string;
};
emailTypeLabel(type: HistoryRow["type"]): string
historySubject(row: HistoryRow): { title: string; detail: string | null }
```

`historySubject` gives what the email was about:

| Type | `title` | `detail` |
|---|---|---|
| `manual`, `daily` | "María López" | "Cumpleaños: Martes 5 de enero de 2027" |
| `weekly` | "Del 28 de diciembre de 2026 al 3 de enero de 2027" | `null` |
| `monthly` | "Enero de 2027" | `null` |

The dates use `getPeriod` and `periodTitle` (spec 08).

### Cause of a failure

`email_log.error` holds `name: message`. `sendErrorMessage` checks these rules in order, ignoring upper and lower case:

| Error | Text |
|---|---|
| `validation_error` whose message contains "testing emails" | "El destinatario no es el correo de la cuenta de Resend. Revísalo en Ajustes." |
| `missing_api_key`, `invalid_api_key`, `restricted_api_key`, `suspended_api_key`, or `validation_error` whose message contains "API key" | "La clave de Resend no es válida o no está activa." |
| `daily_quota_exceeded` | "Se alcanzó el límite diario de correos." |
| `monthly_quota_exceeded` | "Se alcanzó el límite mensual de correos." |
| `rate_limit_exceeded` | "Se enviaron demasiados correos al mismo tiempo." |
| `application_error` whose message contains "Unable to fetch data" | "No se pudo conectar con Resend." |
| `application_error`, `internal_server_error`, `service_unavailable` | "Resend tuvo un problema temporal." |
| Anything else, or `null` | "No se pudo identificar la causa." |

The original error stays in the database. The page never sends it to the browser.

### Data access

New in `src/lib/db/email-log.ts`:

```ts
type ListHistoryParams = {
  q: string;
  result: "sent" | "failed" | undefined;
  type: "manual" | "weekly" | "monthly" | undefined;
  page: number;
};
listEmailHistory(params: ListHistoryParams): Promise<{ rows: HistoryRow[]; total: number; page: number }>
```

- It joins `clients` for the name. With a search, the join is an inner one, so the count and the pages are right.
- The order is `sent_at` descending and then `id`, so rows with the same time never change page.
- It counts first and limits the page to the last one, like `listClients`.
- `escapeLike` moves from `clients.ts` to `src/lib/db/escape-like.ts`, with no change in behavior. Copies of it in the other data files are replaced too.

### Links

| Type | Link text | Destination |
|---|---|---|
| `manual`, `daily` | "Ver felicitación" | `buildGreetingHref(clientId, year of targetDate, { view: "day", date: targetDate })` |
| `weekly` | "Ver semana" | `buildBirthdaysHref({ view: "week", date: periodStart })` |
| `monthly` | "Ver mes" | `buildBirthdaysHref({ view: "month", date: periodStart })` |

These are the same links that the emails carry. The greeting page shows "Volver a Cumpleaños", as it does today.

### Screen

- On a desktop, a table with the columns Fecha de envío, Tipo, Contenido, Destinatario and Resultado, plus the link. On a phone, one card per row with the same data.
- Contenido shows `title`, with `detail` below it.
- Resultado shows a badge. A failed attempt has its cause below the badge.
- The filters are a GET form with two selects, so they work without JavaScript. Each control keeps the others and goes back to page 1.
- `SearchBox` and `PaginationLinks` are reused. Their `status` property becomes optional, because this list has no active or inactive rows. The other lists do not change.
- `loading.tsx` shows skeletons, as in Clientes.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Menu and page title | "Historial" |
| Browser tab | "Historial · InnovaBirthday" |
| Columns | "Fecha de envío" · "Tipo" · "Contenido" · "Destinatario" · "Resultado" |
| Types | "Felicitación manual" · "Felicitación diaria" · "Resumen semanal" · "Resumen mensual" |
| Badges | "Enviado" · "Fallido" |
| Send date | "24/12/2026 a las 09:15" (`formatMexicoDateTime`) |
| Result filter | "Resultado": "Todos" · "Enviados" · "Fallidos" |
| Type filter | "Tipo de correo": "Todos" · "Felicitación manual" · "Resumen semanal" · "Resumen mensual" |
| Filter button | "Filtrar" |
| Empty, no search or filter | "Todavía no hay envíos." |
| Empty, with a search | "No hay resultados para «texto»." |
| Empty, only filters | "No hay resultados con estos filtros." |

### Resulting structure

```
supabase/seed.sql                         + 30 fake log rows
src/
  app/(app)/
    layout.tsx                            + "Historial"
    history/
      page.tsx, loading.tsx
      _components/history-filters.tsx
      _components/history-table.tsx       table and phone cards
  components/
    search-box.tsx, pagination-links.tsx  optional status
  lib/
    list-params.ts                        + parseSendResult, parseEmailType, with tests
    domain/
      send-error.ts, history-entry.ts     each with its .test.ts
    db/
      escape-like.ts                      moved code
      email-log.ts                        + listEmailHistory
      clients.ts and other lists          import escapeLike
```

## Implementation plan

1. **Seed.** Add the 30 rows. Check: `npm run db:reset` works and `email_log` has 30 rows.
2. **Domain functions and parameters.** Create `send-error.ts` and `history-entry.ts`, and add the two parsers, with tests. The tests cover every row of the cause table, an error with no `:`, `null`, the four types, a week across two years, and repeated or unknown parameters. Check: `npm test` passes.
3. **Data access.** Move `escapeLike` and create `listEmailHistory`. Check: `npm run typecheck` passes, and the search in Clientes works as before.
4. **Screen.** Create the page, its table, its cards and its loading state, with pagination, and add the menu link. Make `status` optional in the shared controls. Check: the 30 seed rows appear in two pages, newest first, and each link opens its destination.
5. **Search and filters.** Add `SearchBox`, `history-filters.tsx` and the empty messages. Check: combine a search and both filters, and change page without losing them.
6. **Documentation.** Update each document and its `docs/es/` copy, bumping the version and adding a "Changes" line:
    - `docs/product-spec.md`: Stage 4 becomes Defined, and its "To detail" line is removed.
    - `docs/ui-ux.md`: the Historial row of §2; in §3, the cause of a failure in Spanish and the "Enviado" / "Fallido" badges.
    - `docs/architecture.md`: the new files in §3, and Stage 4 in §7.
    - `docs/emails.md`: the logging row says that Historial shows the attempts.
    - `docs/roadmap.md`: Stage 4 as Defined and the status of this spec.

    `docs/database.md` and `docs/business-rules.md` do not change. Check: the Spanish copies match the English ones.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [x] `npm run db:reset` loads the 30 fake rows with no errors.
- [x] "Historial" appears in the menu between "Plantillas" and "Ajustes", and opens `/history`.
- [x] Without a session, `/history` redirects to `/login`.
- [x] The list shows one row per attempt, newest first, with 25 rows on the first page and 5 on the second.
- [x] Each row shows the send date and time in Mexico, the type, the content, the recipient and the result.
- [x] A birthday with a failed attempt and a successful one appears as two rows.
- [x] Every row of the cause table passes as a unit test.
- [x] A failed row shows its cause in Spanish, and the HTML of the page does not contain the original error.
- [x] Searching a client name shows only the attempts of the matching clients, and no summaries.
- [x] Searching `%` or `_` matches those characters literally.
- [x] The result and type filters work alone, together, and with a search. Changing page keeps them.
- [x] An unknown `result` or `type` in the URL is ignored, and a page past the end shows the last page.
- [x] Each of the three empty messages appears in its case.
- [x] "Ver felicitación" opens the greeting of that client in the year of the birthday. "Ver semana" and "Ver mes" open Cumpleaños on that period.
- [ ] A new manual send appears first when Historial is opened again.
- [x] The screen has no control that writes, resends or deletes.
- [x] On a phone-width screen, the list shows cards and has no horizontal scroll.
- [x] Search, status filter and pagination work as before in Clientes, Plantillas and both company lists.
- [x] Every created or changed module and exported symbol has its TSDoc comment.
- [x] The documents in step 6 and their `docs/es/` copies are updated.

## Decisions

Items marked *(my decision)* were not asked during the definition and should be checked when reviewing this spec.

- **Yes:** search by client, and filters by result and type. **No:** a filter by send month, which can be added when the history grows.
- **Yes:** the cause of a failure in Spanish. **No:** showing Resend's text, which breaks the "no technical detail" rule of [ui-ux.md](../docs/ui-ux.md). **No:** only "Fallido", which would send the user to Supabase.
- **Yes:** a link according to the type of email. **No:** a screen without links, because a failed greeting is sent again from its page.
- **Yes:** one row per attempt. **No:** grouping them, which needs a view or a function in the database.
- **Yes:** only attempts that reached Resend, as specs 09 and 10 decided. *(my decision)*
- **Yes:** the badges say "Enviado" and "Fallido", for an email. Cumpleaños keeps "Enviada" and "Envío fallido", for a greeting. *(my decision)*
- **Yes:** the parameter is `result`, not `status`, which means active or inactive in the other lists. *(my decision)*
- **Yes:** the greeting link returns to Cumpleaños, as the email link does. **No:** a new "Volver a Historial" link; the browser's back button keeps the search and the filters. *(my decision)*
- **No:** an index on `sent_at`. The log grows by a few rows per day, and an index can be added later. *(my decision)*
- **Yes:** fake rows in the seed, so pages, filters and causes can be checked without sending emails. *(my decision)*

## Risks

| Risk | Mitigation |
|---|---|
| Resend changes a name or a message, and the cause is no longer recognized | The general text appears, and the original error stays in the database |
| The user expects to see a greeting that failed because it had no template | Cumpleaños shows "Sin plantilla" and "Sin textos", which is where it is fixed |
| Deleting a client removes its rows, so the history is not a complete record | Accepted in spec 09; the delete dialogs say so |
| The greeting of an old row now looks different, because the template or the name changed | Accepted: the image is generated each time and is not stored (spec 07) |

## What is **not** in this spec

- A filter by date, or grouped attempts.
- Sending again, deleting or exporting from Historial.
- Logging attempts that never reached Resend.
- Delivery, open or bounce tracking.
- The daily greeting itself, or its option in the type filter.

Each one of those, if it lands, goes in its own spec.
