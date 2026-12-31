**English** · [Español](es/product-spec.md)

# InnovaBirthday: Product spec (v0.15)

> Method: spec-driven development (see [process.md](process.md)). This document defines the global scope and the stages. Each stage is built through one or more numbered specs in `specs/`. Any scope change is reflected here first.

**Changes v0.15:** Stage 6 records the holiday calendar of [spec 12](../specs/12-holidays.md): a Feriados screen with one year at a time; official holidays are the mandatory rest days of the law, loaded once per year by a button instead of being preloaded for every year; a notice on Cumpleaños and Feriados when a year is missing; and the holiday name in the Cumpleaños list. The stage stays `Partially defined`, because the greeting and its recovery are in `13-daily-greeting`.

**Changes v0.14:** Stage 4 is `Defined`. [Spec 11](../specs/11-send-history.md) decides the send history: a read-only Historial screen with one row per attempt, search by client, filters by result and type, the cause of each failure in Spanish, and a link to its greeting or its period. Nothing in the database changes.

**Changes v0.13:** Stage 4 is split in two specs. [Spec 10](../specs/10-summaries.md) decides the content of the weekly and monthly summaries, their two extra attempts and the daily scheduled task; the send history goes in `11-send-history`. Every automatic email is sent at 11:00 Mexico time instead of 8:00.

**Changes v0.12:** Stage 3 is defined by [spec 09](../specs/09-manual-send.md): the manual send from the greeting page, the send history, and the Ajustes screen (the recipient email), which moves here from Stage 4. A repeated send asks for confirmation. The two open questions of Stage 3 are closed.

**Changes v0.11:** Stage 3 is split in two specs. [Spec 08](../specs/08-birthdays-screen.md) is the "Cumpleaños" screen, with the day, week and month views and no email; the sending goes in `09-manual-send`. From that screen the greeting carries the year of the birthday.

**Changes v0.10:** Stage 2 is defined by [spec 07](../specs/07-greeting-images.md): each template sets its own texts on a Textos page with a live preview, the greeting also shows the year of the greeting, and the font question is closed.

**Changes v0.9:** Stage 2 is partly decided: backgrounds are 1700 × 1100 pixels from Canva, the greeting shows the full name and the birthday day and month, and each company has one active template per audience ([spec 06](../specs/06-templates.md), [BR-14](business-rules.md#br-14-one-active-template-per-company-and-audience)). The background question leaves §7; the font stays open for spec 07. Deleting a company also deletes its templates ([BR-13](business-rules.md#br-13-soft-delete)). The [roadmap](roadmap.md) splits Stage 2 into `06-templates` and `07-greeting-images` and renumbers the planned specs after them, one number higher.

**Changes v0.8:** Stage 1 adds physical deletion next to deactivation ([spec 05](../specs/05-physical-deletion.md)). Deactivation stays the default; a company with active clients still cannot be deactivated until they are reassigned; a company can be deleted with its clients after a confirmation ([BR-12](business-rules.md#br-12-company-deactivation), [BR-13](business-rules.md#br-13-soft-delete)). The [roadmap](roadmap.md) adds spec `05-physical-deletion` and renumbers the planned specs after it, one number higher.

**Changes v0.7:** translated to English (canonical) with a Spanish copy; glossary moved to [glossary.md](glossary.md); detailed rules moved to [business-rules.md](business-rules.md); email details moved to [emails.md](emails.md); build order moved to [roadmap.md](roadmap.md); new open questions on manual resends and on birth dates without a year.

**Changes v0.6:** monthly and weekly summaries confirmed as separate emails; holidays (official plus company-specific); a single daily email with all greetings; send time 8:00 Mexico time.

## 1. Context and problem
Today the flow is manual: look up dates in Excel → duplicate a Canva template and change the data → send it by email or WhatsApp. It takes time, depends on one person, and a birthday can be forgotten.

## 2. Goal
An internal system that centralizes clients and birthdays, generates the greeting image automatically and sends it on the same day to a designated person, who forwards it to the client. Periodic summaries help anticipate the workload.

## 3. Glossary
See [glossary.md](glossary.md) (Spanish ↔ English ↔ code identifiers).

Example: Client 1 → Internal company A; Client 2 → Internal company B. Client 1 and Client 3 can share the same client company.

## 4. MVP scope
- Login (internal access)
- Management of internal companies, client companies and clients (create, view, edit, delete)
- Image templates per internal company (Female / Male / Universal)
- Greeting image generation with libraries
- Manual sending of the greeting from the system
- Automatic sending: monthly summary, weekly summary and daily greeting (covering weekends and holidays), always to a single recipient
- Holiday calendar
- Simple spreadsheet import
- Simple screens

**Out of the MVP:** direct, automatic sending to the client (email and WhatsApp), visual template editor, advanced roles and permissions, reports, custom email domain.

## 5. Stages
Status: **Defined** = enough to write its spec(s). **Partially defined** = has decisions but open questions remain. **To be detailed** = needs its own clarification session. Build order and the spec(s) of each stage are in [roadmap.md](roadmap.md).

### Stage 0: Foundation and access (Defined)
Next.js project, Supabase and deployment on Vercel. Login with email and password, protected routes, no public sign-up.

### Stage 1: Catalogs and clients (Defined)
CRUD for internal companies, client companies and clients.
- Client fields: name, email, phone, birth date, gender (female / male / unspecified), internal company (required, exactly one), client company (optional), notes, active.
- List with search and filters by internal company, client company and birth month.
- Deactivation is the default (soft delete); a company with active clients cannot be deactivated until they are reassigned ([BR-12](business-rules.md#br-12-company-deactivation)). Physical deletion is also available: deleting a company deletes its clients too, after a confirmation that shows how many ([BR-13](business-rules.md#br-13-soft-delete)).
- Email and date validation.

### Stage 2: Templates and greeting images (Defined)
Templates per internal company with audience Female / Male / Universal (e.g. Internal company A: Female and Male; Internal company B: Universal). Image generated with the client's name over the selected template. Selection rule: [BR-06](business-rules.md#br-06-template-selection).
Decided in [spec 06](../specs/06-templates.md): backgrounds are designed in Canva at 1700 × 1100 pixels, exported without the client's name or the date, and uploaded as PNG or JPG files of 4 MB at most. Each internal company has at most one active template per audience ([BR-14](business-rules.md#br-14-one-active-template-per-company-and-audience)). The greeting shows the client's full name, the birthday day and month, and the year of the greeting (never the birth year).

Decided in [spec 07](../specs/07-greeting-images.md): each template has its own text settings (font, size, color, uppercase, center and maximum width), set on a Textos page with a live preview. The fonts are Raleway Bold, Montserrat Medium and Bold, and Square Peg, which replaces the handwritten name of one design. A template without texts makes no greetings. A long name first gets a smaller size, then two lines; a text that still does not fit is refused, never cut.

### Stage 3: Manual sending and settings (Defined)
"Cumpleaños" screen (Day / Week / Month), decided in [spec 08](../specs/08-birthdays-screen.md): the birthdays of each period, grouped by day, with a link to each greeting. The sending is decided in [spec 09](../specs/09-manual-send.md): a send button on the greeting page, next to the image. The email goes to the recipient set in Ajustes with the image attached; each attempt is logged, and a repeated send asks for confirmation. Ajustes is one screen with one field, the recipient email. Email: [emails.md](emails.md#e1-manual-greeting).

### Stage 4: Monthly and weekly summaries and history (Defined)
The stage is split in two specs: [spec 10](../specs/10-summaries.md) is the summaries, and `11-send-history` the send history.

Two separate emails, both at 11:00 Mexico time ([emails.md](emails.md), [BR-09, BR-10](business-rules.md#br-09-monthly-summary)):
- **Monthly summary:** on day 1 of each month, how many clients have a birthday in the month, broken down by week and internal company, with the name and birthday of each client.
- **Weekly summary:** every Monday, the birthdays of that week (Monday to Sunday), with both companies, whether the greeting was already sent, and a warning when it cannot be made.
- Not duplicated and not sent when there are no birthdays. Sent even on holidays or weekends, because they are informational.
- A summary without a successful send is tried again on the next two days.
- Send history (read-only), in `11-send-history`.

### Stage 5: Spreadsheet import (To be detailed)
Upload .xlsx/.csv with column mapping, preview, duplicate handling and final summary.
*To detail:* format and columns of the real Excel file, how companies (internal and client) are resolved from the file, duplicate rules, rows without a birth year.

### Stage 6: Automatic daily greeting and holiday calendar (Partially defined)
The system generates and sends the greeting on the birthday itself.
- Runs every day at 11:00 Mexico time and **only sends on business days** ([BR-01](business-rules.md#br-01-business-day)).
- Each business day covers that day's birthdays **plus those of the non-business days that follow**, up to the next business day ([BR-03](business-rules.md#br-03-daily-coverage)).
- **One email per run** with all of the day's greetings (images attached). No email when there is nothing to cover ([emails.md](emails.md#e2-daily-greeting)).
- A missing template or an error is logged and flagged in the email.
- A birthday is never sent twice, including manual sends ([BR-07](business-rules.md#br-07-no-double-send)).
- **Holiday calendar** editable from a screen, one year at a time, with two kinds: official Mexican holidays (the mandatory rest days of the law, loaded each year) and company holidays (added by the administrator) ([BR-02](business-rules.md#br-02-holidays)).
- February 29 birthdays are treated as February 28 in non-leap years ([BR-05](business-rules.md#br-05-february-29)).

*To detail:* daily email content (how each client is presented when there are several), what to do if the process fails for a whole day (recovery). If one email per client is preferred in the future, it is a change to this stage.

### Post-MVP
Direct sending to the client (email and WhatsApp), custom email domain, one email per client if preferred.

## 6. Decisions taken
- Two separate entities: internal companies and client companies. No sub-companies.
- A client belongs to exactly one internal company (required); the client company is optional.
- The client's internal company determines the template.
- Each template has its own text settings; there is no single font for all greetings.
- The greeting year is the current year in Mexico City, never the birth year. From the "Cumpleaños" screen it is the year of the birthday ([spec 08](../specs/08-birthdays-screen.md)).
- Three levels of automatic sending: monthly summary (day 1), weekly summary (Monday) and daily greeting on the birthday itself.
- The monthly summary (with weekly breakdown) and the weekly summary are separate emails. Each one has two more attempts, on the next two days ([spec 10](../specs/10-summaries.md)).
- The daily greeting is sent only on business days and covers the weekends and holidays that follow.
- Business day = Monday to Friday that is not a holiday.
- Holidays: official Mexican ones plus company-specific days.
- A single daily email with all of the day's greetings.
- Send time of all automatic emails: 11:00 Mexico time.
- Email with Resend on the free plan, no custom domain for now; everything goes to a single internal recipient who forwards.
- Excel columns and image details are defined in their stages.

## 7. Open questions (by stage)
- **Stage 5:** Which columns does the Excel file have today?
- **Stage 5:** What happens to rows whose birth date has no year? `birth_date` is currently required ([database.md](database.md)).
- **Stage 6:** What to do if the process fails for a whole day? (today: history and manual send)
- **Cross-cutting:** Roughly how many clients and internal users will there be? (needed before choosing the Vercel and Resend plans)
