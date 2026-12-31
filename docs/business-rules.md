**English** · [Español](es/business-rules.md)

# InnovaBirthday: Business rules (v0.8)

Derived from [product-spec.md](product-spec.md) v0.13. This is the single source for domain rules: specs and code refer to them by ID (`BR-xx`). Every example table is meant to become a unit test (Vitest).

**Changes v0.8:** [spec 12](../specs/12-holidays.md) gives BR-02 its content: the official days of the law, the single load of each year and its button, the notice, and the rule for ranges of dates.

**Changes v0.7:** [spec 10](../specs/10-summaries.md) gives BR-09 and BR-10 their content, the weeks trimmed to the month, the two extra attempts, and the table of the days on which each summary is due.

**Changes v0.6:** [spec 09](../specs/09-manual-send.md) makes the manual resend of BR-07 a rule with a confirmation, and BR-13 says that deleting a client deletes its send history.

**Changes v0.5:** [spec 08](../specs/08-birthdays-screen.md) adds BR-16 (the periods of the Cumpleaños screen). BR-15 gives the year of the birthday when the greeting is opened from that screen.

**Changes v0.4:** [spec 07](../specs/07-greeting-images.md) adds BR-15 (the greeting texts and the fit rule), BR-06 gives the "no texts" result, and BR-05 keeps the 29 of February in the birthday text of the greeting.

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
- Two kinds: `official` (Mexican official holidays, loaded each year, see below) and `company` (added by the administrator).
- Both kinds count the same for BR-01.
- At most one holiday per date.
- Official holidays are the mandatory rest days of article 74 of the Ley Federal del Trabajo: January 1; the first Monday of February; the third Monday of March; May 1; September 16; the third Monday of November; December 25; and October 1, every six years from 2024 (the next one is in 2030). Election days are not listed: the one of 2027 falls on a Sunday.
- The official holidays of a year are loaded once, with the "Cargar feriados oficiales" button. It is shown while the year has none and is the current year or a later one, and it adds them with no dialog. A day deleted afterwards is not restored. A company holiday already on an official date keeps its own row.
- An official holiday can be saved only in a year that already has official holidays.
- The notice "Faltan los feriados oficiales de <year>" appears on Cumpleaños and Feriados when the current year has none. From December 1 it also checks the next year.
- A date range adds one holiday per day, up to 31 days. It skips weekends and dates that already have a holiday, and it says how many days it skipped.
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

The birthday text of a greeting keeps the day: a client born on February 29 shows "29 de febrero de 2027" in 2027, followed by the year of the greeting, never the birth year (see [BR-15](#br-15-greeting-texts)).

## BR-06: Template selection
For a client, use the active template of their internal company whose audience matches their gender. If none exists, use that company's active Universal template. If there is none, the result is the controlled error "no template".

| Client gender | Company templates (active) | Result |
|---|---|---|
| female | female, male | female |
| male | universal | universal |
| unspecified | female, male, universal | universal |
| unspecified | female, male | no template |
| female | (none) | no template |
| female | female, without texts | no texts |

When the selected template has no texts saved, the result is "no texts"; the Universal template is not used in its place ([BR-15](#br-15-greeting-texts)).

## BR-07: No double send
A client's birthday (client, target date) is greeted at most once with a successful send. The daily run skips birthdays that already have a successful send, manual or daily. A failed send does not count. After a successful send, the daily run never sends again, and a manual resend is allowed only after the user confirms it in a dialog ([spec 09](../specs/09-manual-send.md)). A resend creates another row in the send log, and the Cumpleaños list keeps showing "Enviada".

## BR-08: Partial failures in the daily email
If an image cannot be generated (e.g. "no template"), the email is still sent with the other images and lists the failures. Each failure is logged.

## BR-09: Monthly summary
Sent on day 1 of each month, every day of the week (business day or not). It counts the month's birthdays broken down by week, and each week by internal company, with the name and birthday of each client. Weeks go from Monday to Sunday and are trimmed to the month, so they add up to its total: January 2027 has the weeks 1–3, 4–10, 11–17, 18–24 and 25–31. Weeks with no birthdays appear with 0. Not sent if there are no birthdays. At most one successful monthly summary per month. Without a successful send, it is tried again on days 2 and 3 (table in [BR-10](#br-10-weekly-summary)).

## BR-10: Weekly summary
Sent every Monday, business day or not. It lists the birthdays from Monday to Sunday of that week, with the internal company, the client company, and the same notices as the Cumpleaños screen: "Enviada", "Envío fallido", "Sin plantilla" and "Sin textos". Not sent if there are no birthdays. At most one successful weekly summary per week. Without a successful send, it is tried again on Tuesday and Wednesday, always for the full week. If Monday is day 1, both summaries are sent.

Days on which each summary is due, if it was not sent yet:

| Today | Weekday | Due |
|---|---|---|
| 2026-12-28 | Monday | Weekly 2026-12-28 |
| 2026-12-30 | Wednesday | Weekly 2026-12-28 |
| 2026-12-31 | Thursday | Nothing |
| 2027-01-01 | Friday | Monthly 2027-01-01 |
| 2027-01-03 | Sunday | Monthly 2027-01-01 |
| 2027-02-01 | Monday | Monthly 2027-02-01 and weekly 2027-02-01 |
| 2027-02-04 | Thursday | Nothing |

## BR-11: Active clients only
Only active, non-deleted clients are covered by summaries and greetings.

## BR-12: Company deactivation
An internal or client company with active clients cannot be deactivated until those clients are reassigned. Deleting such a company is not blocked by this rule: it deletes its clients too, after a confirmation (see BR-13).

## BR-13: Soft delete
Deactivating (`active = false`) is the default, and keeps the history and its references. Physical deletion is the exception, for records that should not exist (test data, mistakes, companies that no longer exist): it removes the row for good, with no undo. Deleting a company also deletes all of its clients and all of its templates (active and inactive) in the same transaction, and their background files after it. The confirmation shows how many of each will be deleted, and a company with clients or templates requires its exact name to be typed. Deleting a client asks for a simple confirmation, and deletes its send history too: its rows in the send log are removed with it ([database.md](database.md#send-log-and-settings-spec-09)). The same happens to the clients of a deleted company. The dialogs say so.

## BR-14: One active template per company and audience
A company has at most one active template for each audience. Creating or reactivating a template when another one of the same company and audience is active asks for a confirmation that names the active template. Confirming deactivates that template, which keeps its row and its background file, and activates the new one. Inactive templates have no limit. A template whose internal company is inactive cannot be reactivated. Deactivating a template leaves its company and audience without an active template, so [BR-06](#br-06-template-selection) gives "no template" for those clients.

| Situation | Result |
|---|---|
| Company A, female: template T1 active; create T2 (female) | Confirmation naming T1. If confirmed, T1 is inactive and T2 is active |
| Company A, female: T1 inactive and no other active; reactivate T1 | T1 is active, no confirmation |
| Company A, female: T1 active; reactivate T2 (inactive) | Confirmation naming T1. Cancelar keeps T1 active and T2 inactive |
| Company A, male: T1 active; create T2 (female) | T2 is active; no conflict, because the audience differs |
| Company B inactive; reactivate its inactive template | Refused: the company must be reactivated first |

## BR-15: Greeting texts
A template makes greetings only when its texts are saved: for the client's name and for the birthday text, the font, size, color, uppercase, center and maximum width ([spec 07](../specs/07-greeting-images.md)). The birthday text is the day and month of the birth date, then the year of the greeting, in Spanish: "9 de diciembre de 2026". The year is the current year in America/Mexico_City, never the birth year. When the greeting is opened from the Cumpleaños screen, the year is the year of the birthday ([BR-16](#br-16-cumpleaños-periods)).

The text is never cut. The usable width is the maximum width times 0.97.

1. Use the largest whole size, from the configured size down to 60% of it (rounded up), at which the text fits on one line.
2. If none fits, use the 60% size on two lines, split at the space that makes the wider line as narrow as possible.
3. If two lines do not fit, the greeting is refused: `name-too-long` for the name, `birthday-too-long` for the birthday text.

| Text | Result |
|---|---|
| "María López", fits at the configured size | One line at the configured size |
| Long name that fits only at a smaller size | One line at the smaller size |
| Name that fits in two lines at 60% | Two lines at 60% |
| Name that does not fit even in two lines | `name-too-long`, no image |
| Birthday text in a box too narrow for two lines | `birthday-too-long`, no image |

## BR-16: Cumpleaños periods
The "Cumpleaños" screen shows the birthdays of one period: a day, a calendar week or a calendar month ([spec 08](../specs/08-birthdays-screen.md)).

| Element | Rule |
|---|---|
| Day | The date itself |
| Week | Monday to Sunday, including the days already past |
| Month | Day 1 to the last day, including the days already past |
| Default | The week of today in Mexico |
| Previous / next | One day, seven days or one month (to day 1 of the month) |

A client appears on the day of the period on which their birthday falls ([BR-04](#br-04-birthday-target-date) and [BR-05](#br-05-february-29)). Only active clients appear ([BR-11](#br-11-active-clients-only)). A day without birthdays is not listed.

A client whose greeting cannot be made shows the badge "Sin plantilla" when no template applies ([BR-06](#br-06-template-selection)), or "Sin textos" when the template has no texts ([BR-15](#br-15-greeting-texts)). Other clients show no badge.

| Client | Period | Shown on |
|---|---|---|
| Born 1990-01-02 | Week 2026-12-28 to 2027-01-03 | 2027-01-02 |
| Born 1992-02-29 | February 2027 | 2027-02-28 |
| Born 1992-02-29 | February 2028 | 2028-02-29 |
| Born 2026-12-23 | Week 2026-12-21 to 2026-12-27 | Not shown: a date on or before the birth date is not a birthday |
