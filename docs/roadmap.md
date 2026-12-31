**English** · [Español](es/roadmap.md)

# InnovaBirthday: Roadmap (v0.20)

Derived from [product-spec.md](product-spec.md) v0.14. Each stage is built through one or more numbered specs in `specs/` (written with `/spec`, implemented with `/spec-impl`, see [process.md](process.md)). Planned spec names are tentative: `/spec` may split a stage when it is too big. Dates are to be defined.

**Changes v0.20:** [`12-holidays`](../specs/12-holidays.md) is `Implemented`: its acceptance criteria are checked, except the CI on the pull request and the items left open in the spec. Stage 6 stays `Partially defined`; `13-daily-greeting` is next.

**Changes v0.19:** Stage 6 has its first spec: [`12-holidays`](../specs/12-holidays.md), which is `Approved` and implemented on its branch, awaiting review. It adds the holiday calendar, the Feriados screen, the load of the official holidays, the notice and the holiday name in Cumpleaños. `13-daily-greeting` comes next; the business-day and coverage rules it needs are already in place. The stage stays `Partially defined`.

**Changes v0.18:** Stage 4 is `Defined`. Its two specs are [`10-summaries`](../specs/10-summaries.md), which is `Implemented`, and [`11-send-history`](../specs/11-send-history.md), which is `Approved` and implemented on its branch, awaiting review. The Historial screen is read-only and changes nothing in the database.

**Changes v0.17:** Stage 4 is split into [`10-summaries`](../specs/10-summaries.md) (the weekly and monthly summaries and the daily scheduled task) and `11-send-history` (the Historial screen). `10-summaries` is `Implemented`: its acceptance criteria are checked, except four that stay open: the CI on the pull request, and the three checks in production (the active schedule, a run by hand and a summary that arrives by itself). The later planned specs move up by one: `12-holidays`, `13-daily-greeting` and `14-import`. The email format no longer blocks the stage.

**Changes v0.16:** Stage 3 is defined: [`09-manual-send`](../specs/09-manual-send.md) covers the send from the greeting page and the Ajustes screen, which moves here from Stage 4. Spec 09 is `Implemented`: its ten steps are built on its branch, and its acceptance criteria are checked except the CI on the pull request. Stage 4 keeps the summaries and history; its spec is `10-summaries-history`. The default recipient is `sol.qfg@innovacorp.mx`, and the Resend account is to be created with that address.

**Changes v0.15:** `08-birthdays-screen` is `Implemented`. Its acceptance criteria are checked, except three that stay open: the CI on the pull request, the "Hoy" badge with the Mexico date when it differs from the server's, and the empty month message without a company filter (every month has active clients in the test data).

**Changes v0.14:** Stage 3 is split into [`08-birthdays-screen`](../specs/08-birthdays-screen.md) (the screen, with no email) and `09-manual-send` (the sending). `08-birthdays-screen` is `Approved`: its steps are done on its branch and await review. The planned specs after it move up by one number: `10-summaries-history-settings`, `11-holidays`, `12-daily-greeting` and `13-import`. The Resend account and the resend policy block only `09-manual-send`.

**Changes v0.13:** `07-greeting-images` is `Implemented`: its acceptance criteria are checked, except the CI on the pull request, `npm run db:reset`, the Vercel preview with the four fonts, the TSDoc check, the phone card badge and the font-service request check, which are still open.

**Changes v0.12:** Stage 2 is `Defined`. [spec 07](../specs/07-greeting-images.md) decides the fonts and the text placement, so the font no longer blocks the stage. `06-templates` is `Implemented`; `07-greeting-images` is `Approved` and being implemented: steps 1 to 9 are done on its branch and wait for review.

**Changes v0.11:** Stage 2 is split into `06-templates` and `07-greeting-images`, and the planned specs after it move up by one number (`08-manual-send` to `12-import`). Spec `06-templates` is `Approved` and being implemented: steps 1 to 9 are done on its branch and await review. Spec `04-clients` is marked `Implemented`, as its acceptance criteria were checked.

**Changes v0.10:** spec `05-physical-deletion` is `Implemented`: its acceptance criteria were checked, with the CI run pending a pull request.

**Changes v0.9:** spec `05-physical-deletion` is added to Stage 1 (physical deletion next to deactivation), and the planned specs after it are renumbered one number higher. Spec `05` is `Approved` and being implemented: steps 1 to 7 are done on its branch and await review; it is marked `Implemented` after its acceptance criteria are checked.

**Changes v0.8:** spec `04-clients` is `Approved` and being implemented: steps 1 to 11 are done on its branch and await review; it is marked `Implemented` after its acceptance criteria are checked in CI and production.

**Changes v0.7:** spec `03-client-companies` is `Implemented`.

**Changes v0.6:** spec `03-client-companies` is implemented on its branch and awaits review before it is marked `Implemented`.

**Changes v0.5:** spec `02-internal-companies` is `Implemented`.

**Changes v0.4:** Stage 1 is split into `02-internal-companies`, `03-client-companies` and `04-clients`; later planned spec numbers move up by one. Spec `02-internal-companies` is implemented and awaits review before it is marked `Implemented`.

**Changes v0.3:** spec `01-base-and-auth` is `Implemented`; M1 reached. The Vercel preview is first exercised by the next pull request.

**Changes v0.2:** Stage 0 spec `01-base-and-auth` is `Approved` and being implemented.

## Dependencies
```mermaid
flowchart LR
  S0[0 Foundation and access] --> S1[1 Catalogs and clients]
  S1 --> S2[2 Templates and images]
  S2 --> S3[3 Manual sending and settings]
  S1 --> S4[4 Summaries and history]
  S3 --> S4
  S3 --> S6[6 Daily greeting and holidays]
  S2 --> S6
  S1 --> S5[5 Spreadsheet import]
```
Stage 4 depends on Stage 3 for the email sending and the history it reuses.

## Stages
| Order | Stage | Product status | Planned spec(s) | Spec status | Blocked by |
|---|---|---|---|---|---|
| 1 | 0. Foundation and access | Defined | [`01-base-and-auth`](../specs/01-base-and-auth.md) | `Implemented` | — |
| 2 | 1. Catalogs and clients | Defined | `02-internal-companies`, `03-client-companies`, `04-clients`, `05-physical-deletion` | `02`, `03`, `04`, `05`: `Implemented` | Stage 0 |
| 3 | 2. Templates and images | Defined | `06-templates`, `07-greeting-images` | `06`: `Implemented`; `07`: `Implemented` | — |
| 4 | 3. Manual sending and settings | Defined | `08-birthdays-screen`, `09-manual-send` | `08`: `Implemented`; `09`: `Implemented` | Resend account (`09` only) |
| 5 | 4. Summaries and history | Defined | [`10-summaries`](../specs/10-summaries.md), [`11-send-history`](../specs/11-send-history.md) | `10`: `Implemented`; `11`: `Approved`, implemented on its branch, awaiting review | — |
| 6 | 6. Daily greeting and holidays | Partially defined | [`12-holidays`](../specs/12-holidays.md), `13-daily-greeting` | `12`: `Implemented`; `13`: `Not started` | Recovery policy (`13` only) |
| 7 | 5. Spreadsheet import | To be detailed | `14-import` | Not started | Real Excel file |

**Order note:** import goes last because it needs the real Excel file. If loading the existing clients is urgent, it can move right after Stage 1; nothing else depends on it.

Spec status values follow the skills: `Draft`, `In review`, `Approved`, `Implemented`, `Obsolete`.

## Milestones
| Milestone | Done when |
|---|---|
| M1: Internal access | Stage 0 in production: login works and every route except `/login` is protected |
| M2: Clients centralized | Stage 1 in production (and Stage 5 if moved earlier): clients loaded in the system instead of Excel |
| M3: Greeting from the system | Stages 2 and 3 in production: an image is generated and emailed with one click |
| M4: Planning ahead | Stage 4 in production: summaries arrive on Mondays and on day 1 |
| M5: Fully automatic | Stage 6 in production: greetings arrive every business day without intervention |
| M6: MVP complete | Every stage, including import, in production |

A stage is done when every acceptance criterion of its specs has been checked in production and the specs are `Implemented`.

## Before starting
- Answer the cross-cutting question on number of clients and users (affects Vercel and Resend plans).
- Create the Resend account with `sol.qfg@innovacorp.mx`, the default recipient (before the spec 09 checks in production).
- Get a sample of the real Excel file (before Stage 5). The background format is settled: Canva, 1700 × 1100 pixels. The fonts are settled by spec 07.

## Post-MVP
- Direct sending to the client (email and WhatsApp).
- Custom email domain.
- One email per client instead of one daily email, if preferred.
