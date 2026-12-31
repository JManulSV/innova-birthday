# SPEC 13 — Daily greeting

> **Status:** Approved
> **Depends on:** SPEC 07, SPEC 09, SPEC 10, SPEC 11, SPEC 12
> **Date:** 2026-12-31
> **Objective:** Email the internal recipient, automatically on every business day, the greeting images of the covered birthdays that have not been sent, with a second run in the afternoon.

## Why this spec exists

It closes Stage 6 ([roadmap](../docs/roadmap.md)) and reaches milestone M5: greetings arrive without anyone asking for them.

It also settles the open question of the stage, what to do when a run fails: a second run the same day, at 15:00.

**Limits**, checked in the Vercel and Resend documentation on 2026-12-31:

- On Hobby, a schedule may run at most once every 15 minutes, and its expression accepts commas, so `0 11,15 * * *` is valid ([limits](https://vercel.com/docs/schedules/limits), [configuration](https://vercel.com/docs/schedules/configuration)).
- A function on Hobby runs for 300 seconds at most, with 2 GB of memory ([source](https://vercel.com/docs/functions/limitations)).
- One email can weigh 40 MB, measured after the Base64 encoding of the attachments ([source](https://resend.com/docs/api-reference/emails/send-email)).
- A repeated idempotency key with the same payload does not send again for 24 hours after a successful send. The documentation does not say what happens after a failed one ([source](https://resend.com/docs/dashboard/emails/idempotency-keys)).

## Prerequisites

- **Specs 10, 11 and 12 in `main`**, with `CRON_SECRET`, Resend and the recipient configured.
- The acceptance criteria marked **(Resend)** need a real API key, and the ones marked **(Production)** need a production deployment.

## Scope

**In:**

- A second daily run: the schedule calls `GET /api/cron/daily` at 11:00 and at 15:00 Mexico time.
- The daily greeting (E2), on business days only ([BR-01](../docs/business-rules.md#br-01-business-day)), for the dates of [BR-03](../docs/business-rules.md#br-03-daily-coverage).
- One email with every pending image attached and, for each client, the same data and link as the manual greeting.
- A list of the greetings that could not be made, with the reason ([BR-08](../docs/business-rules.md#br-08-partial-failures-in-the-daily-email)). It is sent even when no image could be made.
- Several numbered emails when the attachments are too heavy for one.
- One row in `email_log` per client and attempt, with `type = 'daily'`, and a unique index against duplicates.
- Historial: the "Felicitación diaria" filter and the cause of a greeting that could not be made.
- Updates to the global documents that this spec changes, with their `docs/es/` copies.

**Out of scope (for future specs):**

- Recovering a day on which both runs failed. It is sent by hand.
- Turning the daily greeting off, or changing its hours, from Ajustes.
- A button to run it from the app.
- One email per client, other recipients, or sending to the client.
- An alert when a run fails.
- Editing the subject or the text of the email.

## Data model

### Migration `supabase/migrations/<timestamp>_daily_greeting.sql`

The timestamp must be later than the one of the `_holidays` migration.

```sql
create unique index email_log_daily_uniq
  on email_log (client_id, target_date)
  where type = 'daily' and status = 'sent';

-- The scheduled task has no user session, so it reads with the service role.
grant select on public.holidays to service_role;
```

No table or column changes, and no new environment variable. `service_role` downloads the backgrounds from Storage, which needs no new policy.

### Schedule

In `vercel.json`, the `daily` schedule changes from `0 11 * * *` to `0 11,15 * * *`. The rest does not change.

### Domain functions

Pure, in `src/lib/domain/daily-greeting.ts`, with tests:

```ts
type PendingBirthday<T> = { client: T; targetDate: string };

// The birthdays of the covered dates without a successful send, by date.
// Clients keep the order they came in.
pendingBirthdays<T extends { id: string; birth_date: string }>(input: {
  clients: T[]; covered: string[]; sends: GreetingSend[];
}): PendingBirthday<T>[]

// Splits into groups whose encoded size is within the limit.
splitBySize<T>(items: T[], sizeOf: (item: T) => number, limit: number): T[][]
encodedSize(bytes: number): number        // 4 * ceil(bytes / 3)
```

- A successful `manual` or `daily` send counts, and a failed one does not ([BR-07](../docs/business-rules.md#br-07-no-double-send)).
- The target date is the covered date, in its own year ([BR-04](../docs/business-rules.md#br-04-birthday-target-date)). A February 29 birthday follows [BR-05](../docs/business-rules.md#br-05-february-29).
- An item heavier than the limit goes alone in its group.

### Email

`src/lib/email/daily-email.ts`, pure, with tests:

```ts
type DailyClient = GreetingEmailData;                 // as in the manual greeting
type DailyFailure = DailyClient & { reason: string }; // Spanish
buildDailyEmail(input: {
  today: string; greetings: DailyClient[]; failures: DailyFailure[];
  part: number; parts: number;
}): { subject: string; html: string; text: string }
```

The detail lines of one client are built by the same function as in `greeting-email.ts`, which is exported for this.

Text version:

```
Asunto: Felicitaciones de cumpleaños · Jueves 31 de diciembre de 2026

Felicitaciones de cumpleaños listas para reenviar. Las imágenes van adjuntas.

Cliente: María López
Cumpleaños: Viernes 1 de enero de 2027
Empresa interna: Empresa interna 01
Empresa cliente: Empresa cliente 03
Correo: maria@example.com
Teléfono: 33 1234 5678
Ver en InnovaBirthday: <link>

No se pudieron generar:

Cliente: Juan Pérez
Cumpleaños: Sábado 2 de enero de 2027
Empresa interna: Empresa interna 02
Motivo: No hay una plantilla activa para este cliente en su empresa interna.
Ver en InnovaBirthday: <link>
```

- Without images, the subject is "Felicitaciones con errores · <date>", the intro line is "No se pudo generar ninguna felicitación.", and no list heading is added.
- With several parts, the subject ends in "(1 de 2)". The failures go in the first part only.
- Every value is escaped in the HTML, and a line without a value is left out.
- Attachments are named with `greetingFileName`. A repeated name gets `-2`, `-3`.

### Scheduled task

`src/lib/daily-greeting.ts`, server-only:

```ts
type DailyOutcome = "sent" | "nothing-pending" | "not-business-day"
  | "no-recipient" | "not-configured" | "failed" | "not-logged";
type DailyResult = { date: string; outcome: DailyOutcome; greetings: number; failures: number };
sendDailyGreeting(today: string): Promise<DailyResult>
```

In this order:

1. Load the holidays from `today` to 60 days later, and take `getCoveredDates`. When it is empty, stop with `not-business-day`.
2. Load the active clients of those months and the sends of the covered dates, and take `pendingBirthdays`. When it is empty, stop with `nothing-pending`.
3. Without a recipient, stop with `no-recipient`. Without an API key, stop with `not-configured`.
4. Make each image with `generateGreeting`, one after the other, with the year of the target date. A `GreetingError`, or an error thrown for one client, is a failure of that client only.
5. Split the images with `splitBySize`, at 30 MB of encoded size.
6. For each part: build the email, send it, and write its rows before the next part.

| Client | Row in `email_log` |
|---|---|
| Image sent | `sent`, with `provider_id` |
| Image in an email that Resend refused | `failed`, with Resend's `name: message` |
| Image not made | `failed`, with `error = greeting_error: <code>` (`unexpected` for a thrown error) |

- The rows of the clients without an image are written when the first part reaches Resend, whatever its result.
- Rows are written one by one. A unique violation (`23505`) means another delivery wrote it, and it is ignored. Any other write failure after a successful send gives `not-logged`.
- One refused part gives `failed`, and the other parts are still sent.
- `greetings` is the number of images sent, and `failures` the number of clients not sent.

**Second run.** It is the same function. It sends what is still pending: the failed sends, the greetings fixed or clients added after 11:00, and again the list of those that still fail.

**Idempotency key.** With attachments, `daily/<today>/<hash>`, where `hash` is `hashMessage(message)`. Without attachments, `daily/<today>/<hour>/<hash>`, with the hour in Mexico, so the 15:00 list is not taken as a repeat of the 11:00 one.

**Existing functions** get an optional Supabase client, and keep using the session without it: `listHolidays`, `listActiveTemplates`, `backgroundExists`, `downloadBackground`, and therefore `prepareGreeting` and `generateGreeting`.

### Route

`GET /api/cron/daily` runs the due summaries first and then the daily greeting. An error in one does not stop the other.

- The answer changes from an array to `{ summaries: SummaryResult[]; daily: DailyResult }`.
- It is 200 when every summary outcome is fine and the daily one is `sent`, `nothing-pending` or `not-business-day`. Otherwise it is 500.
- The route exports `maxDuration = 300`.
- The JSON and the server log carry dates, outcomes and counts, never names or emails.
- The summaries also run at 15:00, so a failed one is retried the same day. The unique index prevents a second send.

### Historial

- `parseHistoryType` and the type filter accept `daily`, shown as "Felicitación diaria".
- `sendErrorMessage` turns `greeting_error: <code>` into `greetingErrorMessage(code)`. For `unexpected` it says "No se pudo generar la imagen."

### Resulting structure

```
vercel.json                                 11:00 and 15:00
supabase/migrations/<timestamp>_daily_greeting.sql
src/
  app/
    api/cron/daily/route.ts, route.test.ts  + daily greeting
    (app)/history/_components/history-filters.tsx   + option
  lib/
    daily-greeting.ts, daily-greeting.test.ts
    greetings.ts                            optional client parameter
    list-params.ts                          + daily, with its test
    domain/
      daily-greeting.ts, daily-greeting.test.ts
      send-error.ts                         + greeting errors, with its test
    email/
      daily-email.ts, daily-email.test.ts
      greeting-email.ts                     exports the detail lines
    db/
      holidays.ts, templates.ts, template-backgrounds.ts   optional client parameter
      email-log.ts                          history type accepts daily
```

## Implementation plan

1. **Migration.** Create it. Check: `npm run db:reset` applies it, a second `daily` `sent` row for the same client and date is refused, and a second `failed` one is accepted.
2. **Domain.** Create `domain/daily-greeting.ts` with tests: success by manual send, failed only, coverage across two years, February 29, a birth date after the covered date, and the split at the limit. Check: `npm test` passes.
3. **Email.** Create `daily-email.ts` with tests: both subjects, parts, failures, missing fields and a name with `<` and `&`. Check: `npm test` passes, with the tests of the manual greeting unchanged.
4. **Service role access.** Add the optional client parameter to the functions above. Check: `npm run typecheck` passes, and Feriados, the greeting page and "Descargar" work as before.
5. **Daily greeting.** Create `lib/daily-greeting.ts` with tests that use fakes for the data, the images and Resend. Cover each outcome, each row of the log table, the two idempotency keys and a unique violation. Check: `npm test` passes.
6. **Route.** Call it from the route and change the answer, with its tests. Check, with `npm run dev`, `curl` and `?date=`: a business day sends the pending greetings, a second call answers `nothing-pending`, and a Saturday answers `not-business-day`.
7. **Historial.** Add the filter option and the causes. Check: the rows of step 6 are listed and filtered, with their cause.
8. **Schedule.** Change `vercel.json`. Check: `npm run build` passes, and after the deployment Vercel shows `daily` with both hours.
9. **Documentation.** Update each document and its `docs/es/` copy, bumping the version and adding a "Changes" line:
    - `docs/product-spec.md`: Stage 6 becomes Defined; the second run and its recovery; the question leaves §7.
    - `docs/business-rules.md`: BR-07, BR-08 (email without images, repeated list), BR-09 and BR-10 (the 15:00 attempt), and BR-15 (the year of the target date in the daily greeting).
    - `docs/emails.md`: E2 with its content, parts, log and keys; the two hours.
    - `docs/database.md`: the index as created and the new privilege.
    - `docs/architecture.md`: §3 files, §5 flow and hours, §7 and §8.
    - `docs/ui-ux.md`: the Historial filter.
    - `docs/roadmap.md`: the status of this spec and of Stage 6.
    - `docs/glossary.md`: the daily greeting. This file has no copy.

    Check: the Spanish copies match the English ones.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [ ] `npm run db:reset` applies the migration with no errors.
- [ ] The database refuses a second `daily` `sent` row for the same client and target date.
- [ ] On a Saturday, a Sunday or a holiday, nothing is sent, no row is written and the outcome is `not-business-day`.
- [ ] A run on the business day before a weekend or holiday includes the birthdays of every covered date.
- [ ] With `?date=2026-12-31`, a client born on January 2 is greeted with target date 2027-01-02 and 2027 in the image.
- [ ] A birthday already sent, by hand or by the task, is not included. One with only failed attempts is.
- [ ] **(Resend)** One email arrives with the images attached, the same as "Descargar" saves, and the data and link of each client.
- [ ] **(Resend)** A client without a template appears in the failure list with the reason, and the other images are attached.
- [ ] **(Resend)** When no image can be made, an email without attachments arrives with the list.
- [ ] **(Resend)** A second run right after a successful one sends no images. When a failure remains, it sends the list again.
- [ ] **(Resend)** After a send that Resend refused, the next run with the cause fixed delivers the email.
- [ ] A client added or fixed between the two runs is sent by the second one.
- [ ] Images over 30 MB of encoded size are split into numbered emails, with the failures in the first one (unit test).
- [ ] Each client of an attempt that reaches Resend has one `daily` row, as in the log table.
- [ ] Without a recipient or an API key, the route answers 500, and no row is written.
- [ ] An error in the summaries does not stop the daily greeting, and the reverse (unit test).
- [ ] The JSON answer and the server log contain no names or emails.
- [ ] Historial shows and filters "Felicitación diaria", with the cause of each failure in Spanish.
- [ ] Cumpleaños shows "Enviada" after a daily send.
- [ ] The manual send and the summaries work as before.
- [ ] **(Production)** Vercel shows the schedule at 11:00 and 15:00 America/Mexico_City.
- [ ] **(Production)** A greeting arrives by itself on a business day with a birthday.
- [ ] Every created or changed module and exported symbol has its TSDoc comment.
- [ ] The documents in step 9 and their `docs/es/` copies are updated.

## Decisions

Items marked *(my decision)* were not asked during the definition and should be checked when reviewing this spec.

- **Yes:** a second run the same day, at 15:00. **No:** sending the missed days on the next business day, which arrives after the birthday. **No:** only the manual send, which depends on someone noticing.
- **Yes:** the same data per client as the manual greeting, so it can be forwarded without opening the system.
- **Yes:** an email even when no image can be made. **No:** only a row in Historial.
- **Yes:** the second run repeats the failure list, as a reminder. **No:** sending it only once.
- **Yes:** several emails when the images are too heavy. **No:** ignoring the limit.
- **Yes:** always on. **No:** a switch in Ajustes.
- **Yes:** one schedule with two hours, so the summaries also get a same-day attempt. **No:** a second schedule with its own route, only to leave the summaries at 11:00. *(my decision)*
- **Yes:** the split at 30 MB, which leaves room for the text of the email. *(my decision)*
- **Yes:** the year of the target date in the image, as from Cumpleaños. The current year would be wrong for a January birthday greeted on December 31. *(my decision)*
- **Yes:** a greeting that could not be made does not make the run an error, because the email already says it. *(my decision)*
- **Yes:** the failures are stored as `greeting_error: <code>`, so Historial can explain them without a new column. *(my decision)*
- **Yes:** the subjects and texts of the email, and the "(1 de 2)" numbering. *(my decision)*

## Risks

| Risk | Mitigation |
|---|---|
| Both runs fail | Accepted: the failed rows are in Historial, Vercel shows the runs as errors, and the greeting is sent by hand |
| Resend replays a failed answer for the same key, so the second run cannot send | An acceptance criterion checks it; if it happens, the hour is added to every key |
| The email is sent but a row is not written | Images that did not change keep the same key, so Resend does not send them again for 24 hours |
| The pending set changes between runs after a missing row, so an image is sent twice | Accepted: it needs two failures, and a repeated greeting is only forwarded by a person |
| So many images that the function passes 300 seconds | Parts already sent are logged, and the second run sends the rest. Far above the expected use |
| On Hobby, each run starts within 15 minutes of its time | Acceptable |
| The first deployment greets the clients already loaded | It is the purpose of the spec; check the recipient in Ajustes before deploying |

## What is **not** in this spec

- Recovery of past days.
- A switch, other hours or a run button.
- One email per client, or sending to the client.
- Alerts when a run fails.

Each one of those, if it lands, goes in its own spec.
