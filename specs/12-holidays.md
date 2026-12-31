# SPEC 12 — Holiday calendar

> **Status:** Implemented
> **Depends on:** SPEC 08
> **Date:** 2026-12-30
> **Objective:** Let signed-in users keep a yearly calendar of official and company holidays, which decides the business days of the automatic greeting.

## Why this spec exists

It opens Stage 6 ([roadmap](../docs/roadmap.md)). The daily greeting (`13-daily-greeting`) is sent only on business days, so it needs the calendar and the date rules first. This spec sends no email.

The open question of Stage 6, what to do when a whole day fails, belongs to `13-daily-greeting` and does not block this spec.

**Official days**, checked on 2026-12-30:

- Article 74 of the Ley Federal del Trabajo sets the mandatory rest days ([text](https://mexico.justia.com/federales/leyes/ley-federal-del-trabajo/titulo-tercero/capitulo-iii/)).
- October 1, every six years, replaced December 1 in the reform published on 2024-09-30 ([decree](https://gaceta.diputados.gob.mx/PDF/66/2024/sep/DOF30sep2024-Art74LeyFedTrabajo.pdf)). The next one is in 2030.
- Election days are also rest days. The one of 2027 is June 6, a Sunday ([source](https://www.bloomberglinea.com/latinoamerica/mexico/calendario-2027-en-mexico-dias-de-descanso-obligatorio-puentes-oficiales-y-dias-sin-clases-de-la-sep/)), so it is already a non-business day.

## Scope

**In:**

- The `holidays` table, with the official holidays of 2027 already loaded.
- A **Feriados** screen at `/holidays`, one year at a time: add, edit and delete holidays of both kinds.
- An optional end date when adding, which creates one holiday per day.
- A "Cargar feriados oficiales" button, for a year that has no official holidays.
- A notice in Cumpleaños and Feriados when the official holidays of a year are missing.
- The holiday name next to the date in the Cumpleaños list.
- The pure functions of [BR-01](../docs/business-rules.md#br-01-business-day) and [BR-03](../docs/business-rules.md#br-03-daily-coverage), with tests.
- Updates to the global documents that this spec changes, with their `docs/es/` copies.

**Out of scope (for future specs):**

- The daily greeting, its email and its recovery policy (`13-daily-greeting`).
- Reading the calendar from the scheduled task. `13-daily-greeting` gives `service_role` its privilege.
- Loading the official holidays without a person.
- Election days, which fall on Sunday.
- Holy Week, November 2 and December 12. A user can add them as company holidays.
- Holidays that repeat every year by themselves.
- Holidays for a single internal company, and half days.
- Holidays in the summary emails.

## Data model

### Migration `supabase/migrations/<timestamp>_holidays.sql`

The timestamp must be later than `20261229120000_email_log_summaries.sql`.

```sql
create type holiday_kind as enum ('official', 'company');

create table holidays (
  date date primary key check (date between date '2000-01-01' and date '2100-12-31'),
  name text not null check (char_length(name) between 1 and 100),
  kind holiday_kind not null default 'company',
  created_at timestamptz not null default now()
);
```

The same migration also:

- Enables RLS, with `select`, `insert`, `update` and `delete` policies for `authenticated`.
- Grants those four privileges to `authenticated`, and revokes everything from `anon`.
- Inserts the seven official holidays of 2027.

The primary key is the date, so there is at most one holiday per date ([BR-02](../docs/business-rules.md#br-02-holidays)).

### Official holidays

| Day | Name | 2027 |
|---|---|---|
| January 1 | "Año Nuevo" | 2027-01-01 |
| First Monday of February | "Día de la Constitución" | 2027-02-01 |
| Third Monday of March | "Natalicio de Benito Juárez" | 2027-03-15 |
| May 1 | "Día del Trabajo" | 2027-05-01 |
| September 16 | "Día de la Independencia" | 2027-09-16 |
| October 1, every six years from 2024 | "Transmisión del Poder Ejecutivo Federal" | — |
| Third Monday of November | "Día de la Revolución" | 2027-11-15 |
| December 25 | "Navidad" | 2027-12-25 |

### Seed

`supabase/seed.sql` gets two company holidays: 2027-03-26 "Viernes Santo" and 2027-11-02 "Día de Muertos".

### Domain functions

Pure, in `src/lib/domain/`, with tests:

```ts
// business-days.ts
isWeekend(date: string): boolean
isBusinessDay(date: string, holidays: ReadonlySet<string>): boolean      // BR-01
getCoveredDates(today: string, holidays: ReadonlySet<string>): string[]  // BR-03

// official-holidays.ts
officialHolidays(year: number): { date: string; name: string }[]         // in date order
missingOfficialYear(today: string, loadedYears: ReadonlySet<number>): number | null

// holiday-range.ts
planHolidayDates(input: { from: string; to: string | null; existing: ReadonlySet<string> }):
  { dates: string[]; skipped: number }
```

`getCoveredDates` only knows the holidays it receives. Its caller must load the ones after `today` too.

`missingOfficialYear` checks the current year first. From December 1 it also checks the next year:

| Today | Years with official holidays | Result |
|---|---|---|
| 2027-11-30 | 2027 | `null` |
| 2027-12-01 | 2027 | 2028 |
| 2027-12-01 | 2027, 2028 | `null` |
| 2028-01-10 | 2027 | 2028 |
| 2028-12-15 | 2027 | 2028 |

`planHolidayDates` with an end date skips weekends and the dates that are already holidays. Without an end date, or with the same date twice, it is a single day: a weekend is accepted, and only an existing holiday is skipped.

| From | To | Existing | Dates | Skipped |
|---|---|---|---|---|
| 2027-12-21 | 2028-01-01 | 2027-12-25 | 9 | 3 |
| 2027-09-13 | 2027-09-17 | 2027-09-16 | 4 | 1 |
| 2027-12-11 (Saturday) | — | none | 1 | 0 |
| 2027-12-25 | — | 2027-12-25 | 0 | 1 |

### Data access

`src/lib/db/holidays.ts`, server-only, with the user's session:

```ts
type HolidayKind = "official" | "company";
type Holiday = { date: string; name: string; kind: HolidayKind };

listHolidays(period: { from: string; to: string }): Promise<Holiday[]>   // by date
getHoliday(date: string): Promise<Holiday | null>
listOfficialYears(years: number[]): Promise<Set<number>>                 // those with at least one
insertHolidays(rows: Holiday[]): Promise<number>                         // ignores repeated dates
updateHoliday(date: string, input: Holiday):
  Promise<{ ok: true } | { ok: false; reason: "duplicate" | "not_found" }>
removeHoliday(date: string): Promise<boolean>
```

`insertHolidays` saves all its rows in one statement and returns how many it inserted.

## Behavior

### Screen

- `/holidays` shows every holiday of one year, by date, with no pages and no search.
- `?year=` chooses the year. It is read with `parseBirthdayYear`: from 2000 to 2100, and anything else is the current year in Mexico.
- Links to the previous and next year are above the list. They do not go past 2000 or 2100.
- On a desktop, a table with the columns Fecha, Nombre and Tipo, plus the row menu. On a phone, one card per row.
- The row menu has "Editar" and "Eliminar". Both kinds have the same actions.
- `loading.tsx` shows skeletons.

### Add and edit

- `/holidays/new` has Fecha, Fecha final (optional), Nombre and Tipo. Tipo starts as "De la empresa".
- `/holidays/[date]/edit` has Fecha, Nombre and Tipo. A date that is not real or has no holiday shows the not-found page.
- After saving, the app goes to the year of the first date.
- A range has at most 31 days, both ends included.
- When every day of a range is skipped, nothing is saved and the form shows an error.
- An official holiday can only be saved in a year that already has official holidays. Otherwise, one day added by hand would hide the button and the notice while the others are missing. A range is refused if any of its years has none.
- Past dates are accepted.

### Load the official holidays

- The button appears when the year on screen has no official holidays and is the current year or a later one.
- It adds the dates of `officialHolidays(year)` with no dialog, because the list shows the result and each row can be deleted.
- A date that already has a company holiday keeps it.
- The action checks the same two conditions again on the server.

### Notice

- `src/app/(app)/_components/missing-holidays-notice.tsx`, a server component, shows it in Cumpleaños and Feriados.
- It appears when `missingOfficialYear` returns a year, with a link to that year in Feriados.

### Cumpleaños

- A day block whose date is a holiday, of any kind, shows "Feriado: <name>" next to its heading. The text wraps on a phone.
- Holidays without birthdays do not appear, and `buildBirthdayDays` does not change, so the weekly summary stays the same.

### Server Actions

`src/app/(app)/holidays/actions.ts` has `createHolidays`, `updateHoliday`, `deleteHoliday` and `loadOfficialHolidays`. Each one checks the session, validates with Zod, and refreshes `/holidays` and `/birthdays`.

### Interface text (Spanish)

| Where | Text |
|---|---|
| Menu and page title | "Feriados", between Plantillas and Historial |
| Browser tab | "Feriados · InnovaBirthday" |
| Year links | "Anterior" · "Siguiente", with the year between them |
| Date in the list | "Lunes 15 de marzo" (`dayHeading`) |
| Types | "Oficial" · "De la empresa" |
| Buttons | "Agregar" · "Cargar feriados oficiales" |
| Form titles | "Nuevo feriado" · "Editar feriado" |
| Hint of Fecha final | "Opcional. Agrega cada día del rango, sin sábados, domingos ni días que ya son feriado." |
| Saved, one day | "Feriado guardado." |
| Saved, range | "Feriados agregados: 9. Días omitidos: 3." |
| Official loaded | "Feriados oficiales agregados: 7." |
| Deleted | "Feriado eliminado." |
| Delete dialog | "¿Eliminar «Navidad»?" · "Sábado 25 de diciembre de 2027 dejará de ser feriado. Esta acción no se puede deshacer." |
| Empty year | "No hay feriados en 2028." |
| Notice | "Faltan los feriados oficiales de 2028." with the link "Ir a Feriados" |
| Cumpleaños | "Feriado: Navidad" |

| Error | Text |
|---|---|
| Date missing or not real | "Escribe una fecha válida." |
| Year outside 2000 to 2100 | "El año debe estar entre 2000 y 2100." |
| End before start | "La fecha final debe ser igual o posterior a la fecha." |
| Range too long | "El rango no puede pasar de 31 días." |
| Name empty / too long | "Escribe el nombre." · "El nombre no puede pasar de 100 caracteres." |
| Date already used | "Ya hay un feriado en esa fecha." |
| Every day of the range skipped | "Todos los días del rango ya son feriado o fin de semana." |
| Official in a year without official holidays | "Primero carga los feriados oficiales de 2028." |
| Official holidays already loaded | "Los feriados oficiales de 2028 ya están cargados." |
| Holiday not found | "No se encontró el feriado." |

### Resulting structure

```
supabase/
  migrations/<timestamp>_holidays.sql
  seed.sql                                  + 2 company holidays
src/
  app/(app)/
    layout.tsx                              + "Feriados"
    _components/missing-holidays-notice.tsx
    birthdays/page.tsx                      + notice and holidays
    birthdays/_components/birthday-list.tsx + holiday name
    holidays/
      page.tsx, loading.tsx, new/page.tsx, [date]/edit/page.tsx
      actions.ts, schema.ts, schema.test.ts
      _components/holiday-form.tsx, holiday-table.tsx,
        holiday-row-actions.tsx, load-official-button.tsx
  lib/
    birthday-params.ts                      exports its first and last year
    domain/
      business-days.ts, official-holidays.ts, holiday-range.ts   each with its .test.ts
    db/
      holidays.ts
      database.types.ts                     regenerated
```

## Implementation plan

1. **Migration, types and seed.** Create the migration, add the two seed rows and run `npm run db:types`. Check: after `npm run db:reset`, `holidays` has 9 rows, a repeated date is refused, and `anon` cannot read the table.
2. **Business days.** Create `business-days.ts` with tests. The tests cover every row of the BR-01 and BR-03 tables. Check: `npm test` passes.
3. **Official holidays and ranges.** Create `official-holidays.ts` and `holiday-range.ts` with tests. The tests cover 2027, 2028 and 2030 (with October 1), and both tables of this spec. Check: `npm test` passes.
4. **List.** Create `holidays.ts`, the page with its year links, table, cards and loading state, and the menu link. Check: 2027 shows 9 rows and 2028 shows the empty message.
5. **Add and edit.** Create the schema with tests, the form, its two pages and the two actions. Check: add one day, add a range, edit a date, and see each error next to its field.
6. **Delete and load.** Create the row menu with its dialog, the button and their two actions. Check: load 2028, see 7 rows and no button; delete one and see that the button does not return.
7. **Notice and Cumpleaños.** Create the notice, show it on both screens, and add the holiday name to the list. Check: March 2027 shows "Feriado: Natalicio de Benito Juárez" on day 15. Delete the official holidays of the current year and see the notice.
8. **Documentation.** Update each document and its `docs/es/` copy, bumping the version and adding a "Changes" line:
    - `docs/product-spec.md`: Stage 6 records what this spec decides, and "holiday screen" leaves its "To detail" line. The stage stays Partially defined.
    - `docs/business-rules.md`: BR-02, with the list of official days, the single load per year, the notice and the range rule.
    - `docs/database.md`: `holidays` as created, with its policies and privileges, and how the official holidays are loaded.
    - `docs/ui-ux.md`: the Feriados row of §2; in §3, the list by year, the notice and the holiday name in Cumpleaños.
    - `docs/architecture.md`: the new files in §3, the Stage 6 line in §7 and the holiday risk in §8.
    - `docs/roadmap.md`: the status of this spec.
    - `docs/glossary.md`: Cobertura uses `getCoveredDates`. This file has no copy.

    `docs/emails.md` does not change. Check: the Spanish copies match the English ones.

## Acceptance criteria

- [ ] `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass locally, and the CI workflow passes on the pull request.
- [x] `npm run db:reset` applies the migration and the seed with no errors, and the official rows of 2027 match `officialHolidays(2027)`.
- [x] The database refuses a second holiday on the same date, and `anon` can neither read nor write the table.
- [x] Every row of the BR-01 and BR-03 tables passes as a unit test.
- [x] `officialHolidays` returns 7 days for 2027 and 2028, and 8 for 2030, with October 1.
- [x] Every row of the `missingOfficialYear` and `planHolidayDates` tables passes as a unit test.
- [x] "Feriados" appears in the menu between "Plantillas" and "Historial". Without a session, `/holidays` redirects to `/login`.
- [x] The list shows only the holidays of the chosen year, by date, with their type. An invalid `year` shows the current one.
- [x] Adding a day without an end date creates one holiday, also on a Saturday or a Sunday.
- [x] Adding 2027-12-21 to 2028-01-01 creates 9 holidays and the message says that 3 days were skipped.
- [x] A range of 32 days, an end before the start, and a range with every day skipped show their error and save nothing.
- [x] Adding or moving a holiday to a date that already has one shows "Ya hay un feriado en esa fecha." and changes nothing.
- [ ] Date, name and type can be edited in both kinds of holiday.
- [x] Deleting asks for confirmation with the name and the date. Cancelar deletes nothing.
- [ ] The button appears in the current and later years without official holidays, and in no other year.
- [x] The button adds the official holidays of that year and then disappears. It does not return after deleting only some of them.
- [x] A company holiday on an official date is still there, unchanged, after the load.
- [x] Saving an official holiday in a year without official holidays is refused with its message.
- [x] The notice appears in Cumpleaños and Feriados when the current year has no official holidays, and its link opens that year. It disappears after the load.
- [ ] Cumpleaños shows "Feriado: <name>" on a day with birthdays that is a holiday, in the three views, and nothing on other days.
- [x] The weekly and monthly summaries do not change: their tests pass without edits.
- [ ] On a phone-width screen, Feriados shows cards, and neither Feriados nor Cumpleaños has horizontal scroll.
- [ ] Every created or changed module and exported symbol has its TSDoc comment (`database.types.ts` excluded).
- [x] The documents in step 8 and their `docs/es/` copies are updated.

## Decisions

Items marked *(my decision)* were not asked during the definition and should be checked when reviewing this spec.

- **Yes:** a button that loads the official holidays of a year. **No:** loading them from the scheduled task, which has more parts and could bring back a deleted day. **No:** loading several years in a migration, which ends in a code change.
- **Yes:** only the mandatory rest days of the law. **No:** preloading Holy Week, November 2 and December 12, which would have to be deleted every year if the company works.
- **Yes:** official holidays can be edited and deleted, like the company ones. **No:** read-only, because the company may work on one of those days.
- **Yes:** a single load per year. **No:** a button that adds the missing days, because it would offer again the ones deleted on purpose.
- **Yes:** an optional end date that creates one row per day. **No:** storing ranges, because the business day rule needs dates and each day can change on its own.
- **Yes:** a range skips weekends and existing holidays, and says how many. **No:** refusing the whole range.
- **Yes:** the notice is also in Cumpleaños, the home page, because nobody opens Feriados every day.
- **Yes:** the BR-01 and BR-03 functions are in this spec, so spec 13 only has the sending.
- **Yes:** the holiday name in Cumpleaños, so the user knows why a greeting leaves early.
- **No:** election days. They fall on Sunday, so they change no send. *(my decision)*
- **Yes:** an official holiday needs a year that is already loaded. *(my decision)*
- **Yes:** at most 31 days per range, so a wrong year does not create hundreds of rows. *(my decision)*
- **Yes:** the button appears only from the current year on, because past holidays change no send. *(my decision)*
- **Yes:** a company holiday stays when the official ones are loaded. Both kinds count the same. *(my decision)*
- **Yes:** the load has no dialog. *(my decision)*
- **No:** search and pages in Feriados. A year has few rows. *(my decision)*

## Risks

| Risk | Mitigation |
|---|---|
| The law changes, and `officialHolidays` is out of date | The dates can be edited, added and deleted; the function is one table to change |
| Nobody loads the new year, so greetings are sent on a holiday instead of before it | The notice appears from December 1 on the home page, until the year is loaded |
| All the official holidays of a year are deleted on purpose, and the notice returns | Accepted: it is unlikely, and one official day is enough to hide it |
| If this is deployed before 2027, the notice asks for the official holidays of 2026 | Accepted: it lasts until December 31, and nothing depends on them |
| A holiday is added after its greetings were already sent, or is deleted after they were sent early | Nothing is sent twice: spec 13 follows [BR-07](../docs/business-rules.md#br-07-no-double-send) |

## What is **not** in this spec

- The daily greeting, its email or its recovery.
- The privilege of the scheduled task to read the calendar.
- An automatic yearly load, or holidays that repeat by themselves.
- Holidays per internal company, or half days.
- Holidays in the summary emails.

Each one of those, if it lands, goes in its own spec.
