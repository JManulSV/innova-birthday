**English** · [Español](es/emails.md)

# InnovaBirthday: Email catalog (v0.4)

Derived from [product-spec.md](product-spec.md) v0.14. Single place for every email the system sends. Each email's subject and body are closed in the spec of its stage; this document is updated in the same change.

**Changes v0.4:** the logging row says that Historial ([spec 11](../specs/11-send-history.md)) shows every attempt, with its result and the cause of a failure in Spanish. No email changes.

**Changes v0.3:** E3 and E4 are defined by [spec 10](../specs/10-summaries.md): their subjects, bodies, log rows, extra attempts and idempotency key. The scheduled time changes from 8:00 to 11:00, and Vercel Schedules replaces the cron.

**Changes v0.2:** E1 is defined by [spec 09](../specs/09-manual-send.md): its subject, body, attachment, log rows, the Resend rule and its idempotency key.

## Common to all emails
| Item | Value |
|---|---|
| Provider | Resend, free plan ([architecture.md](architecture.md#6-known-constraint-resend-without-a-custom-domain)) |
| Sender | `onboarding@resend.dev` until there is a custom domain |
| Recipient | Single internal recipient, `settings.notify_email` |
| Language | Spanish |
| Format | Simple HTML with a plain-text alternative and a link to the system |
| Logging | Every attempt is written to `email_log` with `sent` or `failed`, and Historial shows them ([spec 11](../specs/11-send-history.md)) |
| Scheduled time | 11:00 Mexico time (Vercel Schedules). On the Hobby plan the run starts within the next 15 minutes, on Pro within 1 minute |

## Summary
| ID | Email | Trigger | Stage | Idempotency key |
|---|---|---|---|---|
| E1 | Manual greeting | "Enviar" button on the greeting page | 3 | Resend key `manual/<clientId>/<targetDate>/<sentCount>/<sha256>` |
| E2 | Daily greeting | Daily task, business days only | 6 | `(client_id, target_date)` per covered client |
| E3 | Weekly summary | Daily task, Mondays (again on Tuesday and Wednesday if not sent) | 4 | Resend key `weekly/<periodStart>/<sha256>`, and `(type, period_start)` = Monday |
| E4 | Monthly summary | Daily task, day 1 (again on days 2 and 3 if not sent) | 4 | Resend key `monthly/<periodStart>/<sha256>`, and `(type, period_start)` = day 1 |

## E1: Manual greeting
- **When:** the user presses "Enviar" (or "Volver a enviar") on the greeting page, opened from "Cumpleaños" or from "Clientes" ([spec 09](../specs/09-manual-send.md)).
- **Recipient:** the address saved in Ajustes (`settings.notify_email`).
- **Subject:** `Felicitación de <full name> · <birthday date>`, for example `Felicitación de María López · Miércoles 9 de diciembre de 2026`.
- **Body (text):**
```
Felicitación de cumpleaños lista para reenviar. La imagen va adjunta.

Cliente: María López
Cumpleaños: Miércoles 9 de diciembre de 2026
Empresa interna: Empresa interna 01
Empresa cliente: Empresa cliente 03
Correo: maria@example.com
Teléfono: 33 1234 5678

Ver en InnovaBirthday: <link>
```
- **Content:** the greeting image attached as JPG (`felicitacion-<name>.jpg`). The company, email and phone lines are left out when the client has no value. The link opens the greeting of that client for the same year, in the day view, and it is `APP_URL` plus the path. The HTML version escapes every value.
- **Before sending:** if that birthday already has a successful send, the user confirms the resend ([BR-07](business-rules.md#br-07-no-double-send)).
- **Log:** one row per attempt that reaches Resend, `type = 'manual'`, with `client_id`, `target_date`, `recipient`, and `status` `sent` (with `provider_id`) or `failed` (with `error`, Resend's `name: message`).
- **Resend rule:** the sender `onboarding@resend.dev` delivers only to the address of the Resend account. Any other recipient returns a validation error, which is logged as `failed` and shown as "No se pudo enviar la felicitación. Vuelve a intentarlo." ([architecture.md](architecture.md#6-known-constraint-resend-without-a-custom-domain)).
- **Idempotency key:** `manual/<clientId>/<targetDate>/<sentCount>/<sha256>`. `sentCount` is the number of successful sends of that birthday, and the hash covers the whole message, the attachment included. Two simultaneous clicks send one email; a confirmed resend has a new `sentCount`, so it is sent; a corrected name changes the hash, so it is sent too.

## E2: Daily greeting
- **When:** every business day at 11:00; covers the dates of [BR-03](business-rules.md#br-03-daily-coverage).
- **Not sent:** on non-business days, or when nothing is pending.
- **Content:** one email with every pending greeting image attached; for each client, at least name, internal company and birthday date. If some images failed (e.g. "no template"), a list of failures ([BR-08](business-rules.md#br-08-partial-failures-in-the-daily-email)). Exact layout: to be defined in Stage 6.
- **Log:** one row per covered client, `type = 'daily'`.
- **Size:** verify Resend's total attachment limit; split into several emails if exceeded (Stage 6).

## E3: Weekly summary
- **When:** every Monday at 11:00, business day or not ([BR-10](business-rules.md#br-10-weekly-summary)). Without a successful send, again on Tuesday and Wednesday, for the same week.
- **Not sent:** when there are no birthdays from Monday to Sunday.
- **Subject:** `Resumen semanal de cumpleaños · <week>`, for example `Resumen semanal de cumpleaños · Del 4 al 10 de enero de 2027`.
- **Body (text):**
```
3 cumpleaños esta semana.

Martes 5 de enero
- María López · Empresa interna 01 · Empresa cliente 03 · Enviada
- Juan Pérez · Empresa interna 02 · Sin plantilla

Sábado 9 de enero
- Ana Ruiz · Empresa interna 01

Ver en InnovaBirthday: <link>
```
- **Content:** the days with birthdays, and for each client the internal company, the client company if any, and the notices of the Cumpleaños list ("Enviada", "Envío fallido", "Sin plantilla", "Sin textos"). The HTML version is a table (Fecha, Cliente, Empresa interna, Empresa cliente, Avisos) and escapes every value. The link opens that week in Cumpleaños.
- **Never included:** the email, phone, age or birth year of a client. No attachments.
- **Log:** one row per attempt that reaches Resend, `type = 'weekly'`, `period_start` = that Monday, with no client.
- **Idempotency key:** `weekly/<periodStart>/<sha256>`; the hash covers the whole message. The unique index on `email_log` refuses a second successful row ([database.md](database.md#idempotency)).

## E4: Monthly summary
- **When:** day 1 of each month at 11:00 ([BR-09](business-rules.md#br-09-monthly-summary)). Without a successful send, again on days 2 and 3, for the same month.
- **Not sent:** when there are no birthdays in the month.
- **Subject:** `Resumen mensual de cumpleaños · <month>`, for example `Resumen mensual de cumpleaños · Enero de 2027`.
- **Body (text):**
```
12 cumpleaños este mes.

Del 1 al 3 de enero: 0

Del 4 al 10 de enero: 3
Empresa interna 01: 2
- María López · Martes 5 de enero
- Ana Ruiz · Sábado 9 de enero
Empresa interna 02: 1
- Juan Pérez · Martes 5 de enero
...

Ver en InnovaBirthday: <link>
```
- **Content:** the total of the month, and every week trimmed to the month with its total, also the ones with 0. Each week lists its internal companies with the name and birthday of each client. No notices and no client company. The HTML version is a table (Empresa interna, Cliente, Fecha) and escapes every value. The link opens that month in Cumpleaños.
- **Never included:** the email, phone, age or birth year of a client. No attachments.
- **Log:** one row per attempt that reaches Resend, `type = 'monthly'`, `period_start` = day 1, with no client.
- **Idempotency key:** `monthly/<periodStart>/<sha256>`, as in E3.
