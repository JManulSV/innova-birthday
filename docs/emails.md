**English** · [Español](es/emails.md)

# InnovaBirthday: Email catalog (v0.2)

Derived from [product-spec.md](product-spec.md) v0.12. Single place for every email the system sends. Each email's subject and body are closed in the spec of its stage; this document is updated in the same change.

**Changes v0.2:** E1 is defined by [spec 09](../specs/09-manual-send.md): its subject, body, attachment, log rows, the Resend rule and its idempotency key.

## Common to all emails
| Item | Value |
|---|---|
| Provider | Resend, free plan ([architecture.md](architecture.md#6-known-constraint-resend-without-a-custom-domain)) |
| Sender | `onboarding@resend.dev` until there is a custom domain |
| Recipient | Single internal recipient, `settings.notify_email` |
| Language | Spanish |
| Format | Simple HTML with a plain-text alternative and a link to the system |
| Logging | Every attempt is written to `email_log` with `sent` or `failed` |
| Scheduled time | 8:00 Mexico time (cron at 14:00 UTC) |

## Summary
| ID | Email | Trigger | Stage | Idempotency key |
|---|---|---|---|---|
| E1 | Manual greeting | "Enviar" button on the greeting page | 3 | Resend key `manual/<clientId>/<targetDate>/<sentCount>/<sha256>` |
| E2 | Daily greeting | Daily cron, business days only | 6 | `(client_id, target_date)` per covered client |
| E3 | Weekly summary | Daily cron, Mondays | 4 | `(type, period_start)` = Monday |
| E4 | Monthly summary | Daily cron, day 1 | 4 | `(type, period_start)` = day 1 |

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
- **When:** every business day at 8:00; covers the dates of [BR-03](business-rules.md#br-03-daily-coverage).
- **Not sent:** on non-business days, or when nothing is pending.
- **Content:** one email with every pending greeting image attached; for each client, at least name, internal company and birthday date. If some images failed (e.g. "no template"), a list of failures ([BR-08](business-rules.md#br-08-partial-failures-in-the-daily-email)). Exact layout: to be defined in Stage 6.
- **Log:** one row per covered client, `type = 'daily'`.
- **Size:** verify Resend's total attachment limit; split into several emails if exceeded (Stage 6).

## E3: Weekly summary
- **When:** every Monday at 8:00, business day or not ([BR-10](business-rules.md#br-10-weekly-summary)).
- **Not sent:** when there are no birthdays from Monday to Sunday.
- **Content:** table with the week's birthdays (date, name, internal company; client company if any). Exact format: to be defined in Stage 4.
- **Log:** one row, `type = 'weekly'`, `period_start` = that Monday.

## E4: Monthly summary
- **When:** day 1 of each month at 8:00 ([BR-09](business-rules.md#br-09-monthly-summary)).
- **Not sent:** when there are no birthdays in the month.
- **Content:** total birthdays in the month and count per week. Whether the breakdown also includes internal company: to be defined in Stage 4.
- **Log:** one row, `type = 'monthly'`, `period_start` = day 1.
