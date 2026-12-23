**English** · [Español](es/business-rules.md)

# InnovaBirthday: Business rules (v0.3)

Derived from [product-spec.md](product-spec.md) v0.9. This is the single source for domain rules: specs and code refer to them by ID (`BR-xx`). Every example table is meant to become a unit test (Vitest).

**Changes v0.3:** [spec 06](../specs/06-templates.md) adds BR-14 (one active template per company and audience; activating another one replaces it after a confirmation) and extends BR-13: deleting a company also deletes its templates, and its confirmation counts them.

**Changes v0.2:** [spec 05](../specs/05-physical-deletion.md) changes BR-12 (it blocks deactivation only) and BR-13 (deactivation is the default; physical deletion is also available).

All dates are `YYYY-MM-DD` strings in Mexico time (America/Mexico_City). "Today" always means today in Mexico, never the server's date.

## BR-01: Business day
A business day is a Monday to Friday whose date is not in the holiday calendar (any kind).

| Date | Weekday | Holiday? | Business day |
|---|---|---|---|
| 2026-12-07 | Mon | No | Yes |
| 2026-12-12 | Sat | No | No |
| 2026-12-25 | Fri | Yes | No |

## BR-02: Holidays
- Two kinds: `official` (Mexican official holidays, preloaded each year) and `company` (added by the administrator).
- Both kinds count the same for BR-01.
- At most one holiday per date.
- The official list is reviewed every year, including special cases such as the presidential inauguration every six years (October 1, 2030 next).

## BR-03: Daily coverage
On a business day, the daily run covers today plus every consecutive non-business day after it, up to (not including) the next business day. On a non-business day the daily run sends nothing.

| Run date | Situation | Covered dates |
|---|---|---|
| Mon 2026-12-07 | Normal day | 12-07 |
| Fri 2026-12-11 | Weekend follows | 12-11, 12-12, 12-13 |
| Sat 2026-12-12 | Not a business day | (nothing) |
| Tue (holiday on Wed) | Holiday follows | Tue, Wed |
| Thu (Fri holiday) | Holiday + weekend | Thu, Fri, Sat, Sun |
| Thu 2026-12-24 | Fri 12-25 holiday + weekend | 12-24, 12-25, 12-26, 12-27 |
| Thu 2026-12-31 | Fri 2027-01-01 holiday + weekend | 2026-12-31, 2027-01-01, 2027-01-02, 2027-01-03 |

## BR-04: Birthday target date
The target date of a birthday is the covered date on which it falls, **in that date's own year**. In the last example of BR-03, a client born 1990-01-02 has target date `2027-01-02`, not `2026-01-02`.

## BR-05: February 29
Clients born on February 29 have their birthday on February 28 in non-leap years.

| Year | Born 02-29: birthday |
|---|---|
| 2027 | 2027-02-28 |
| 2028 | 2028-02-29 |

## BR-06: Template selection
For a client, use the active template of their internal company whose audience matches their gender. If none exists, use that company's active Universal template. If there is none, the result is the controlled error "no template".

| Client gender | Company templates (active) | Result |
|---|---|---|
| female | female, male | female |
| male | universal | universal |
| unspecified | female, male, universal | universal |
| unspecified | female, male | no template |
| female | (none) | no template |

## BR-07: No double send
A client's birthday (client, target date) is greeted at most once with a successful send. The daily run skips birthdays that already have a successful send, manual or daily. A failed send does not count. Whether a manual resend is allowed after a successful send is an open question for Stage 3.

## BR-08: Partial failures in the daily email
If an image cannot be generated (e.g. "no template"), the email is still sent with the other images and lists the failures. Each failure is logged.

## BR-09: Monthly summary
Sent on day 1 of each month, every day of the week (business day or not). It counts the month's birthdays broken down by week. Not sent if there are no birthdays. At most one successful monthly summary per month.

## BR-10: Weekly summary
Sent every Monday, business day or not. It lists the birthdays from Monday to Sunday of that week. Not sent if there are no birthdays. At most one successful weekly summary per week. If Monday is day 1, both summaries are sent.

## BR-11: Active clients only
Only active, non-deleted clients are covered by summaries and greetings.

## BR-12: Company deactivation
An internal or client company with active clients cannot be deactivated until those clients are reassigned. Deleting such a company is not blocked by this rule: it deletes its clients too, after a confirmation (see BR-13).

## BR-13: Soft delete
Deactivating (`active = false`) is the default, and keeps the history and its references. Physical deletion is the exception, for records that should not exist (test data, mistakes, companies that no longer exist): it removes the row for good, with no undo. Deleting a company also deletes all of its clients and all of its templates (active and inactive) in the same transaction, and their background files after it. The confirmation shows how many of each will be deleted, and a company with clients or templates requires its exact name to be typed. Deleting a client asks for a simple confirmation. What happens to the send history of a deleted client is an open question for Stage 3 ([database.md](database.md#open-questions)).

## BR-14: One active template per company and audience
A company has at most one active template for each audience. Creating or reactivating a template when another one of the same company and audience is active asks for a confirmation that names the active template. Confirming deactivates that template, which keeps its row and its background file, and activates the new one. Inactive templates have no limit. A template whose internal company is inactive cannot be reactivated. Deactivating a template leaves its company and audience without an active template, so [BR-06](#br-06-template-selection) gives "no template" for those clients.

| Situation | Result |
|---|---|
| Company A, female: template T1 active; create T2 (female) | Confirmation naming T1. If confirmed, T1 is inactive and T2 is active |
| Company A, female: T1 inactive and no other active; reactivate T1 | T1 is active, no confirmation |
| Company A, female: T1 active; reactivate T2 (inactive) | Confirmation naming T1. Cancelar keeps T1 active and T2 inactive |
| Company A, male: T1 active; create T2 (female) | T2 is active; no conflict, because the audience differs |
| Company B inactive; reactivate its inactive template | Refused: the company must be reactivated first |
