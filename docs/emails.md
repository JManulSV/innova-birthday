**English** · [Español](es/emails.md)

# InnovaBirthday: Email catalog (v0.1)

Derived from [product-spec.md](product-spec.md) v0.7. Single place for every email the system sends. Each email's subject and body are closed in the spec of its stage; this document is updated in the same change.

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
| E1 | Manual greeting | Button on the "Cumpleaños" screen | 3 | `(client_id, target_date)`, see open question |
| E2 | Daily greeting | Daily cron, business days only | 6 | `(client_id, target_date)` per covered client |
| E3 | Weekly summary | Daily cron, Mondays | 4 | `(type, period_start)` = Monday |
| E4 | Monthly summary | Daily cron, day 1 | 4 | `(type, period_start)` = day 1 |

## E1: Manual greeting
- **When:** the user presses send for a client on the "Cumpleaños" screen.
- **Content:** one client's greeting image attached. Subject and body: to be defined in Stage 3.
- **Before sending:** warn if that birthday already has a successful send ([BR-07](business-rules.md#br-07-no-double-send)).
- **Log:** one row, `type = 'manual'`, with `client_id` and `target_date`.
- **Open:** whether a resend after a successful send is allowed.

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
