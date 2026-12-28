# SPEC 09 — Manual send

> **Status:** Implemented
> **Depends on:** SPEC 04, SPEC 05, SPEC 07, SPEC 08
> **Date:** 2026-12-24
> **Objective:** Let signed-in users email a client's greeting image to the internal recipient from the greeting page, with every attempt logged and a warning before sending the same birthday again.

## Why this spec exists

It closes Stage 3 ([roadmap](../docs/roadmap.md)) and reaches milestone M3: a greeting is generated and emailed from the system. It also creates the base that later specs reuse: the Resend wrapper, the send log and the recipient setting.

The Ajustes screen was planned for Stage 4. It moves here because sending needs a recipient, and changing it should not need a developer.

**Resend limits**, checked in its documentation on 2026-12-24:

- `onboarding@resend.dev` only delivers to the email address of the Resend account ([source](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)).
- The free plan allows 100 emails per day and 3,000 per month ([source](https://resend.com/docs/knowledge-base/account-quotas-and-limits)).
- One email can weigh 40 MB, attachments included ([source](https://resend.com/docs/api-reference/emails/send-email)). A greeting weighs about 0.4 MB (spec 07).

## Prerequisites

- **Resend account.** It does not exist yet. It must be created with the recipient's email address, and then an API key is needed. Every step can be built without it, but the acceptance criteria marked **(Resend)** cannot be checked.
- **Production variables.** `SUPABASE_SERVICE_ROLE_KEY` and `APP_URL` must be set in Vercel before this spec is deployed. Without them the app does not start.

## Scope

**In:**

- An **Enviar** button on the greeting page, next to "Descargar". It works when the page is opened from Cumpleaños and from Clientes.
- The birthday date that will be sent, the recipient and the last send, shown next to the button.
- Resending after a successful send, with a confirmation dialog that says when it was sent and to whom.
- One email per send (E1): the image attached, the client's data and contact, and a link to the system.
- The `email_log` table, with one row per attempt, successful or failed.
- The `settings` table and an **Ajustes** screen at `/settings`, with the recipient's email as its only field.
- "Enviada" and "Envío fallido" badges in the Cumpleaños list.
- Deleting a client also deletes its send history. The delete dialogs say so.
- One dependency: `resend`.
- Three environment variables: `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` and `APP_URL`.
- Updates to the global documents that this spec changes, with their `docs/es/` copies.

**Out of scope (for future specs):**

- A send button in the Cumpleaños list, or sending several greetings at once.
- The Historial screen (`10-summaries-history`).
- Automatic sending and the summaries (`10-summaries-history`, `12-daily-greeting`).
- Sending directly to the client, several recipients, or choosing the recipient on each send.
- Editing the subject or the text of the email.
- Recording which user pressed the button.
- Automatic retries, and tracking whether the email was opened or bounced.
- A custom sender domain.

## Data model

### Migration `supabase/migrations/<timestamp>_email_log_settings.sql`

The timestamp must be later than `20261223120000_template_config.sql`.

```sql
create type email_type as enum ('manual','daily','weekly','monthly');
create type send_status as enum ('sent','failed');

create table email_log (
  id uuid primary key default gen_random_uuid(),
  type email_type not null,
  client_id uuid references clients(id) on delete cascade,
  target_date date,                         -- the birthday, in its own year (BR-04)
  recipient text not null,
  status send_status not null,
  provider_id text,                         -- Resend message id
  error text,
  sent_at timestamptz not null default now(),
  check (type not in ('manual','daily') or (client_id is not null and target_date is not null))
);
create index email_log_target_idx on email_log (target_date, client_id);

create table settings (                     -- single row; no row means "no recipient yet"
  id int primary key default 1 check (id = 1),
  notify_email text not null check (char_length(notify_email) between 3 and 254),
  updated_at timestamptz not null default now()
);
create trigger settings_set_updated_at before update on settings
  for each row execute function set_updated_at();
```

The same migration enables RLS and sets the privileges:

| Table | `authenticated` | `service_role` | `anon` |
|---|---|---|---|
| `email_log` | `select` | `select`, `insert` | Nothing |
| `settings` | `select`, `insert`, `update` | `select` | Nothing |

- Each operation of `authenticated` has its policy. `service_role` skips RLS, but it still needs the table privileges.
- `authenticated` cannot write the log, so nobody can alter it from the browser.
- The cascade also covers `delete_internal_company` and `delete_client_company`, because both delete the clients. Those functions do not change.
- `period_start` and the unique indexes for the summaries and the daily greeting arrive with the specs that use them.
- No unique index covers `manual`, because resending is allowed.

### Environment variables

| Variable | Required | Use |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Writes `email_log`. Locally, `npx supabase status` shows it |
| `APP_URL` | Yes | Base of the link in the email. Locally, `http://localhost:3000` |
| `RESEND_API_KEY` | No | Without it, or when empty, the app works and "Enviar" shows its message |

`src/lib/env.ts` validates them. None starts with `NEXT_PUBLIC_`. `.env.example`, both READMEs and `ci.yml` (with placeholders) include them.

### Domain functions

Pure, in `src/lib/domain/`, with tests:

```ts
// greeting-sends.ts
type GreetingSend = { clientId: string; targetDate: string; status: "sent" | "failed"; recipient: string; sentAt: string };
type SendSummary = { status: "sent" | "failed"; recipient: string; sentAt: string; sentCount: number };
summarizeSends(sends: GreetingSend[]): SendSummary | null
summarizeByBirthday(sends: GreetingSend[]): Map<string, SendSummary>   // key: `${clientId}|${targetDate}`

// birthdays.ts (added)
birthdayToGreet(birthDate: string, year: number): string | null

// mexico-date.ts (added)
formatMexicoDateTime(instant: string): string   // "24/12/2026 a las 09:15"
```

- `summarizeSends` receives the sends of one birthday. It returns the latest successful one. If none was successful, it returns the latest failed one. With no sends it returns `null`.
- A failed resend after a successful send still counts as sent ([BR-07](../docs/business-rules.md#br-07-no-double-send)).
- `birthdayToGreet` uses `birthdayInYear` ([BR-05](../docs/business-rules.md#br-05-february-29)). It returns `null` when the date is on or before the birth date.

### Email

`src/lib/email/`:

```ts
// greeting-email.ts: pure, with tests
type GreetingEmailData = {
  fullName: string; internalCompany: string; clientCompany: string | null;
  email: string | null; phone: string | null; targetDate: string; url: string;
};
buildGreetingEmail(data: GreetingEmailData): { subject: string; html: string; text: string }

// resend.ts: server-only
type EmailMessage = { to: string; subject: string; html: string; text: string;
  attachments: { filename: string; content: Buffer }[] };
isEmailConfigured(): boolean
sendEmail(message: EmailMessage, idempotencyKey: string): Promise<
  { ok: true; providerId: string } | { ok: false; error: string }>
```

- Sender: `InnovaBirthday <onboarding@resend.dev>`, a constant in `resend.ts`.
- Every value is escaped before it goes into the HTML. Lines without a value are left out.
- The attachment is the JPG of `generateGreeting`, named with `greetingFileName`.
- The link is `APP_URL` plus `buildGreetingHref(clientId, year, { view: "day", date: targetDate })`.
- `sendEmail` turns both the errors that Resend returns and the network errors it throws into `{ ok: false }`.

Text of the email:

```
Asunto: Felicitación de María López · Miércoles 9 de diciembre de 2026

Felicitación de cumpleaños lista para reenviar. La imagen va adjunta.

Cliente: María López
Cumpleaños: Miércoles 9 de diciembre de 2026
Empresa interna: Empresa interna 01
Empresa cliente: Empresa cliente 03
Correo: maria@example.com
Teléfono: 33 1234 5678

Ver en InnovaBirthday: <link>
```

The date is the target date, written with `periodTitle("day", …)`. For a client born on February 29 it says February 28 in non-leap years, while the image says "29 de febrero" (BR-05).

### Data access

```ts
// src/lib/db/supabase-admin.ts: service role client, server-only, no cookies
createSupabaseAdminClient(): SupabaseClient<Database>

// src/lib/db/email-log.ts
listGreetingSends({ from, to, clientId? }: { from: string; to: string; clientId?: string }): Promise<GreetingSend[]>
insertEmailLog(row): Promise<void>        // the only function that uses the service role

// src/lib/db/settings.ts
getNotifyEmail(): Promise<string | null>
saveNotifyEmail(email: string): Promise<void>
```

`listGreetingSends` reads the `manual` and `daily` rows whose `target_date` is between `from` and `to`, both included. Like `listBirthdayClients`, it throws if Supabase cuts the result at 1000 rows.

### Server Actions

**`sendGreeting(clientId, year, confirmResend)`** in `clients/[id]/greeting/actions.ts`:

```ts
type SendGreetingResult =
  | { ok: true; recipient: string }
  | { ok: false; reason: "already-sent"; sentAt: string; recipient: string }
  | { ok: false; reason: "error"; message: string };
```

It works in this order:

1. Check the session, and validate the id and the year (2000 to 2100).
2. Load the client and calculate the target date with `birthdayToGreet`.
3. Check the recipient and `isEmailConfigured()`.
4. Read the earlier sends. If one was successful and `confirmResend` is false, return `already-sent`.
5. Generate the image. A `GreetingError` returns its message.
6. Send the email.
7. Write one row in `email_log`, `sent` or `failed`, and revalidate `/birthdays` and the greeting page.

- Failures in steps 1 to 5 are not logged, because nothing was sent.
- `error` stores the name and message that Resend returned. The user sees only the Spanish message. The server log carries the client id, the target date and the error name.
- If the email was sent but the row could not be written, the user sees the "not logged" message.

**Idempotency key.** `manual/<clientId>/<targetDate>/<sentCount>/<hash>`. `sentCount` is the number of successful sends so far, and `hash` is the SHA-256 of the complete message. Two simultaneous clicks produce the same key, and Resend sends only one email within 24 hours. A confirmed resend has a new `sentCount`, so it is sent. A corrected name or template changes the hash, so it is sent too.

**`saveSettings(previous, formData)`** in `settings/actions.ts` checks the session, validates the email with Zod (trimmed, 254 characters at most) and saves the row.

### Screens

**Greeting page.** A "Envío" section appears below the image, only when the greeting can be made:

| Situation | Shows |
|---|---|
| Never sent | Birthday, recipient and "Enviar" |
| Sent | The same, the last send and "Volver a enviar", which opens the dialog |
| Only failed attempts | The same, the last failed attempt and "Enviar" |
| No recipient | The message and "Ir a Ajustes", with no send button |
| The date is not a birthday | The message, with no send button |

- The first send asks for no confirmation: the image, the date and the recipient are in view.
- While sending, the button is disabled and shows a spinner.
- If someone else sent it after the page was opened, the action returns `already-sent` and the dialog opens.
- After sending, a toast appears and the section shows the new state without reloading.

**Cumpleaños list.** Each client shows "Enviada" or "Envío fallido" for that birthday, before the "Sin plantilla" and "Sin textos" badges.

**Ajustes.** One field with the current email, and "Guardar". It is the last item of the side menu.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Section title | "Envío" |
| Data | "Cumpleaños: Sábado 2 de enero de 2027" · "Destinatario: correo" |
| Last send | "Enviada el 24/12/2026 a las 09:15 a correo." · "El último intento falló el 24/12/2026 a las 09:15." |
| Buttons | "Enviar" · "Volver a enviar" · "Enviando…" |
| Dialog | Title "¿Volver a enviar la felicitación?" · "Ya se envió el 24/12/2026 a las 09:15 a correo. Se enviará otro correo a correo." · "Cancelar", "Volver a enviar" |
| Success | "Felicitación enviada a correo." |
| No recipient | "Falta el correo del destinatario." · "Ir a Ajustes" |
| Not a birthday | "Esa fecha no es un cumpleaños de este cliente." |
| Not configured | "El envío de correos todavía no está configurado." |
| Send failed | "No se pudo enviar la felicitación. Vuelve a intentarlo." |
| Not logged | "La felicitación se envió, pero no se pudo guardar en el historial. No la envíes otra vez." |
| Badges | "Enviada" · "Envío fallido" |
| Menu and page title | "Ajustes" |
| Field | "Correo del destinatario" |
| Field help | "Aquí llegan las felicitaciones para reenviarlas. Mientras no haya un dominio propio, debe ser el correo con el que se creó la cuenta de Resend." |
| Field errors | "Escribe un correo válido." · "El correo no puede pasar de 254 caracteres." |
| Settings toast | "Ajustes guardados." |
| Delete a client (added) | "También se eliminará su historial de envíos." |
| Delete a company with clients (added) | "También se eliminará el historial de envíos de sus clientes." |

### Resulting structure

```
package.json                                + resend
.env.example, README.md, README.es.md       + the three variables
.github/workflows/ci.yml                    + placeholders
supabase/migrations/<timestamp>_email_log_settings.sql
supabase/seed.sql                           + settings row with destinatario@example.com
src/
  app/(app)/
    layout.tsx                              + "Ajustes", last in the menu
    settings/
      page.tsx, actions.ts, schema.ts, schema.test.ts
      _components/settings-form.tsx
    birthdays/
      page.tsx                              + sends of the period
      _components/birthday-list.tsx         + badges
    clients/
      _components/client-row-actions.tsx    + history sentence in the delete dialog
      [id]/greeting/
        page.tsx                            + "Envío" section
        actions.ts, actions.test.ts
        _components/send-greeting.tsx       button, dialog and toasts
  lib/
    env.ts                                  + three variables
    domain/
      greeting-sends.ts, greeting-sends.test.ts
      birthdays.ts, mexico-date.ts, company-deletion.ts     changed, with their tests
    email/
      greeting-email.ts, greeting-email.test.ts, resend.ts
    db/
      supabase-admin.ts, email-log.ts, settings.ts
      database.types.ts                     regenerated
```

## Implementation plan

1. **Migration and types.** Create the migration, add the seed row and run `npm run db:types`. Check: `npm run db:reset` applies it. As `authenticated`, inserting into `email_log` is refused. Deleting a client with log rows deletes them.
2. **Environment.** Add the three variables to `env.ts`, `.env.example`, both READMEs and `ci.yml`. Check: the app starts without `RESEND_API_KEY`, and fails naming the variable without `APP_URL`.
3. **Ajustes.** Create `db/settings.ts`, the page, the form, the action and the menu link. Check: save an email, reload and see it. An invalid email shows its message.
4. **Domain functions.** Create `greeting-sends.ts`, and add `birthdayToGreet` and `formatMexicoDateTime`, with tests. The tests cover: success then failure, only failures, no sends, two years of the same client, February 29, a year before the birth, and an instant that is another day in UTC. Check: `npm test` passes.
5. **Email.** Install `resend`. Create `greeting-email.ts` with tests, and `resend.ts`. The tests cover: missing optional fields, a name with `<` and `&`, and the subject. Check: `npm test` and `npm run build` pass.
6. **Send action.** Create `supabase-admin.ts`, `email-log.ts` and `sendGreeting`, with tests that use fakes for the session, the data and Resend. The tests cover each result, that only steps 6 and 7 write a row, and the idempotency key. Check: `npm test` passes.
7. **Greeting page.** Create `send-greeting.tsx` and the "Envío" section. Check: without an API key, "Enviar" shows its message and logs nothing. With an invalid key, the attempt is logged as failed. With the real key, the email arrives.
8. **Badges in Cumpleaños.** Read the sends of the period and show the badges. Check: a sent greeting shows "Enviada" in the three views, and only in the year that was sent.
9. **Delete dialogs.** Add the history sentence to the client dialog and to `deletionWarning`, with its tests. Check: open both dialogs.
10. **Documentation.** Update each document and its `docs/es/` copy, bumping the version and adding a "Changes" line:
    - `docs/product-spec.md`: Stage 3 becomes Defined. The Ajustes screen moves from Stage 4 to Stage 3. The two Stage 3 questions leave §7.
    - `docs/business-rules.md`: BR-07 (the daily run never repeats; a manual resend is allowed with a confirmation) and BR-13 (the send history is deleted with the client).
    - `docs/database.md`: both tables as created, Idempotency, the privileges, and the two closed questions.
    - `docs/emails.md`: E1 with its content, its resend rule and its idempotency key.
    - `docs/architecture.md`: §3 folders, §6 verified, and the three variables.
    - `docs/ui-ux.md`: §2 (Ajustes in Stage 3) and §3 (a repeated send asks for confirmation; the send badges).
    - `docs/roadmap.md`: the status of this spec, and `10-summaries-history-settings` becomes `10-summaries-history`.
    - `docs/glossary.md`: "Envío manual" is sent from the greeting page. This file is bilingual and has no copy.

    Check: the Spanish copies match the English ones.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [x] `npm run db:reset` applies the migration with no errors.
- [x] A signed-in user can read `email_log` but cannot insert, update or delete its rows through the Supabase API. An anonymous user can read neither table.
- [x] The app starts without `RESEND_API_KEY`. In that case "Enviar" shows "El envío de correos todavía no está configurado." and writes no row.
- [x] "Ajustes" is the last item of the menu. Saving a valid email keeps it after a reload, and an invalid one shows its message and saves nothing.
- [x] Without a recipient, the greeting page shows "Falta el correo del destinatario." with the link to Ajustes, and no send button.
- [x] **(Resend)** "Enviar" delivers one email to the recipient, with the same image that "Descargar" saves.
- [x] **(Resend)** The email has the subject and lines of the "Email" section. A client without client company, email or phone has no empty lines.
- [x] **(Resend)** The link in the email opens the greeting of that client with the same year when there is a session.
- [x] Each attempt that reaches Resend writes one row, `sent` with its `provider_id` or `failed` with its `error`.
- [x] A failed send shows "No se pudo enviar la felicitación. Vuelve a intentarlo.", with no technical detail.
- [x] After a successful send, the page shows the date, time in Mexico and recipient without reloading, and the button says "Volver a enviar".
- [x] "Volver a enviar" opens the dialog. "Cancelar" sends nothing, and confirming sends another email and writes another row.
- [x] If the greeting was sent from another tab, "Enviar" opens the dialog instead of sending.
- [x] Two simultaneous sends of the same greeting use the same idempotency key (unit test).
- [x] A greeting opened from Cumpleaños for January 2027 is logged with a `target_date` in 2027. Opened from Clientes, it uses the current year, and the page shows that date before sending.
- [x] A client born on 02-29 is logged with `target_date` 2027-02-28 for 2027.
- [x] A year in which the client had not been born, or the birth year itself, shows "Esa fecha no es un cumpleaños de este cliente." and a forged request sends nothing.
- [x] Cumpleaños shows "Enviada" after a success, even if a later resend failed, and "Envío fallido" when every attempt failed. A birthday of another year shows no badge.
- [x] A client whose greeting cannot be made shows its message, as before, and no "Envío" section.
- [x] Deleting a client, or a company with clients, deletes their rows of `email_log`, and both dialogs say so.
- [x] `sendGreeting` and `saveSettings` do nothing without a session.
- [x] The service role key does not appear in the files of `.next/static`.
- [x] On a phone-width screen, the greeting page and Ajustes have no horizontal scroll.
- [x] Every created or changed module and exported symbol has its TSDoc comment (vendored `src/components/ui/` and `database.types.ts` excluded).
- [x] The documents in step 10 and their `docs/es/` copies are updated.

## Decisions

Items marked *(my decision)* were not asked during the definition and should be checked when reviewing this spec.

- **Yes:** a manual resend after a successful send, with a confirmation. It covers a deleted email or a corrected name. **No:** blocking it, which forces a send outside the system.
- **Yes:** the `settings` table and the Ajustes screen now. **No:** loading the email by hand in Supabase, or an environment variable, because both need a developer to change it.
- **Yes:** sending only from the greeting page, so the image is seen first. **No:** a button in the list.
- **Yes:** sending from Clientes too. **No:** only from Cumpleaños. The year from Clientes is the current one, so the page shows the full date before sending.
- **Yes:** deleting a client deletes its send history. **No:** keeping the rows without the client. **No:** blocking the deletion, which would change spec 05.
- **Yes:** the client's email and phone in the message, so the recipient can forward it without opening the system. These data go through Resend.
- **Yes:** two badges, "Enviada" and "Envío fallido", so failed sends are noticed. **No:** only "Enviada".
- **Yes:** the delete dialogs mention the history. *(my decision)*
- **Yes:** no confirmation on the first send. The page already shows what will be sent. *(my decision)*
- **Yes:** any birthday can be sent, past or future. It allows sending a missed one or preparing January in December. A greeting sent early counts as sent for the daily run (BR-07). *(my decision)*
- **Yes:** `RESEND_API_KEY` is optional, so the app can be deployed before the account exists. *(my decision)*
- **Yes:** the log is written with the service role, as `database.md` says. **No:** an insert policy for users, who could then write false sends. *(my decision)*
- **Yes:** Resend's idempotency key against double clicks. **No:** a "sending" row in the database, which would be stuck if the function stops halfway. *(my decision)*
- **Yes:** `APP_URL` as a variable. **No:** taking the address from the request, which the visitor can alter. *(my decision)*
- **Yes:** the email is built with plain strings. **No:** React Email, unnecessary for one simple message. *(my decision)*
- **No:** recording who pressed the button. It was not asked for, and a column can be added later. *(my decision)*

## Risks

| Risk | Mitigation |
|---|---|
| The recipient is not the email of the Resend account, so every send fails | The help text in Ajustes explains it; the failure is logged with Resend's reason |
| The deployment fails because a required variable is missing in Vercel | It is a prerequisite, and the startup error names the variable |
| Someone sends a January greeting from Clientes in December, with the past year | The full date appears next to the button; Cumpleaños is still the recommended path |
| The email was sent but the row was not written, so it looks unsent | The message says not to send it again; the same key prevents a duplicate for 24 hours if nothing changed |
| Personal data in the email and in Resend | Only one internal recipient; the server log never includes names, emails or phones |
| The link in the email asks for a session and then opens Cumpleaños, not the greeting | Accepted: login always goes to the home page (spec 01), and the email already has the image |
| The 100 daily emails run out | Far above the expected use; the attempt is logged as failed and can be repeated the next day |

## What is **not** in this spec

- Sending from the list, or several greetings at once.
- The Historial screen, the summaries or any automatic sending.
- Sending to the client, or to several recipients.
- Editing the email before sending.
- Recording who sent it, automatic retries, or open and bounce tracking.
- A custom sender domain.

Each one of those, if it lands, goes in its own spec.
