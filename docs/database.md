**English** · [Español](es/database.md)

# InnovaBirthday: Database (v0.16)

Derived from [product-spec.md](product-spec.md) v0.13. Before v0.5 this was section 2 of the technical plan (`plan-tecnico.md` v0.4). This document describes the target schema; the real schema is created step by step through migrations in the specs that need it.

**Changes v0.16:** [spec 12](../specs/12-holidays.md) gives the `holidays` table its checks on `date` and `name`, its policies and privileges, and the loading of the official holidays. Migration `20261230120000_holidays.sql` creates it with the 2027 official holidays.

**Changes v0.15:** [spec 10](../specs/10-summaries.md) adds `period_start` to `email_log`, its check and the unique index `email_log_summary_uniq` (migration `20261229120000_email_log_summaries.sql`). `service_role` can read `clients`, `internal_companies`, `client_companies` and `templates`, for the scheduled task.

**Changes v0.14:** [spec 09](../specs/09-manual-send.md) creates `email_log` and `settings` (migration `20261224120000_email_log_settings.sql`). Both have RLS and explicit privileges: `authenticated` cannot write the send log, and `anon` has no access. Deleting a client deletes its send history. The two open questions of Stage 3 are closed.

**Changes v0.13:** no schema change for [spec 08](../specs/08-birthdays-screen.md): the Cumpleaños screen reads the existing `birth_month` column of `clients` and the `templates` table. The open question on manual sends now names `09-manual-send`.

**Changes v0.12:** the `templates` table gets its `config` column with [spec 07](../specs/07-greeting-images.md) (migration `20261223120000_template_config.sql`): a JSON object with the text settings of the name and of the birthday, null until the texts are saved ([BR-15](business-rules.md#br-15-greeting-texts)). The existing policies and table privileges already cover it.

**Changes v0.11:** the `templates` table becomes real with [spec 06](../specs/06-templates.md) (migration `20261222120000_templates.sql`): no `width`, `height` or `config` yet (`config` comes with spec 07), and a name check, a unique `background_path`, `created_at`, RLS and grants. The private Storage bucket `template-backgrounds` and its policies come in the same migration, with the functions `create_template` and `activate_template`. `delete_internal_company` also deletes templates and returns their background paths (migration `20261222120100_company_deletion_templates.sql`).

**Changes v0.10:** two functions, `delete_internal_company` and `delete_client_company` (migration `20261221120000_company_deletion.sql`, [spec 05](../specs/05-physical-deletion.md)), delete a company and its clients in one transaction. They are `security invoker`, and only `authenticated` can execute them. No table or column changes; the foreign keys from `clients` still block a plain `delete` of a company with clients.

**Changes v0.9:** `clients` ([spec 04](../specs/04-clients.md)) gets length checks on `full_name` (1 to 100), `email` (1 to 254), `phone` (digits, spaces and `+ - ( )`, 1 to 20) and `notes` (1 to 500); `birth_date` starts at 1900-01-01; a stored generated column `birth_month` serves the monthly filter; the `updated_at` trigger (the first table to use it); RLS and table grants; 40 fake clients in the seed.

**Changes v0.8:** `client_companies` gets a length check on `name` (1 to 100) and on `notes` (1 to 500; an empty value is stored as `null`), a case-insensitive unique index on `name`, RLS policies and table grants ([spec 03](../specs/03-client-companies.md)).

**Changes v0.7:** table privileges are documented next to RLS: every migration that creates a table grants `authenticated` access explicitly, because production does not grant it by default (fix for spec 02).

**Changes v0.6:** `internal_companies` gets a length check and a case-insensitive unique index on `name`, and its RLS policies are listed ([spec 02](../specs/02-internal-companies.md)).

**Changes v0.5:** `target_date` is the covered date in its own year (was "in the current year"); the index on `clients` uses valid expression syntax; template uniqueness applies only to active templates; open questions on manual resends and birth dates without a year.

## Entity diagram
```mermaid
erDiagram
  internal_companies ||--o{ clients : "has"
  client_companies |o--o{ clients : "groups"
  internal_companies ||--o{ templates : "owns"
  clients ||--o{ email_log : "greeted in"
  internal_companies {
    uuid id PK
    text name
    boolean active
  }
  client_companies {
    uuid id PK
    text name
    text notes
    boolean active
  }
  clients {
    uuid id PK
    text full_name
    date birth_date
    gender gender
    uuid internal_company_id FK
    uuid client_company_id FK
    boolean active
  }
  templates {
    uuid id PK
    uuid internal_company_id FK
    text name
    audience audience
    text background_path
    boolean active
    jsonb config
  }
  holidays {
    date date PK
    text name
    holiday_kind kind
  }
  email_log {
    uuid id PK
    email_type type
    uuid client_id FK
    date target_date
    date period_start
    send_status status
  }
  settings {
    int id PK
    text notify_email
  }
```

## Schema
```sql
create type gender as enum ('female','male','unspecified');
create type audience as enum ('female','male','universal');
create type email_type as enum ('manual','daily','weekly','monthly');
create type send_status as enum ('sent','failed');
create type holiday_kind as enum ('official','company');

create table internal_companies (          -- our own companies
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index internal_companies_name_uniq
  on internal_companies (lower(name));      -- case-insensitive, counts inactive rows

create table client_companies (            -- companies the clients belong to
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  notes text check (notes is null or char_length(notes) between 1 and 500),  -- empty is stored as null
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index client_companies_name_uniq
  on client_companies (lower(name));        -- case-insensitive, counts inactive rows

create table clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 100),
  email text check (email is null or char_length(email) between 1 and 254),
  phone text check (phone is null or phone ~ '^[0-9 +()-]{1,20}$'),
  birth_date date not null check (birth_date >= date '1900-01-01'),   -- see open question on rows without a year
  birth_month smallint generated always as (extract(month from birth_date)::smallint) stored,
  gender gender not null default 'unspecified',
  internal_company_id uuid not null references internal_companies(id),
  client_company_id uuid references client_companies(id),   -- optional
  notes text check (notes is null or char_length(notes) between 1 and 500),  -- empty is stored as null
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_birthday_idx
  on clients ((extract(month from birth_date)), (extract(day from birth_date)));

-- Keeps updated_at current. First table in the project to use it.
create function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger clients_set_updated_at before update on clients
  for each row execute function set_updated_at();

create table templates (
  id uuid primary key default gen_random_uuid(),
  internal_company_id uuid not null references internal_companies(id),
  name text not null check (char_length(name) between 1 and 100),
  audience audience not null,
  background_path text not null unique,    -- object name in the template-backgrounds bucket
  active boolean not null default true,
  created_at timestamptz not null default now(),
  config jsonb check (config is null or jsonb_typeof(config) = 'object')  -- text settings of the greeting (SPEC 07); null until the texts are saved
);
create unique index templates_active_uniq
  on templates (internal_company_id, audience) where active;

create table holidays (                    -- editable holiday calendar
  date date primary key check (date between date '2000-01-01' and date '2100-12-31'),
  name text not null check (char_length(name) between 1 and 100),
  kind holiday_kind not null default 'company',
  created_at timestamptz not null default now()
);

create table email_log (
  id uuid primary key default gen_random_uuid(),
  type email_type not null,
  client_id uuid references clients(id) on delete cascade,  -- manual and daily; deleting a client deletes its history
  target_date date,                        -- manual and daily: the covered birthday date, in its own year (BR-04)
  period_start date,                       -- weekly (Monday) and monthly (day 1); spec 10
  recipient text not null,
  status send_status not null,
  provider_id text,                        -- Resend message id
  error text,
  sent_at timestamptz not null default now(),
  check (type not in ('manual','daily') or (client_id is not null and target_date is not null)),
  constraint email_log_period_check
    check (type not in ('weekly','monthly') or period_start is not null)  -- spec 10
);

create table settings (                    -- single row; no row means "no recipient yet"
  id int primary key default 1 check (id = 1),
  notify_email text not null check (char_length(notify_email) between 3 and 254),
  updated_at timestamptz not null default now()
);
```

## Idempotency
```sql
create unique index email_log_summary_uniq   -- spec 10
  on email_log (type, period_start) where type in ('weekly','monthly') and status = 'sent';
create unique index email_log_daily_uniq     -- Stage 6, not created yet
  on email_log (client_id, target_date) where type = 'daily' and status = 'sent';
```
- A summary has at most one successful row per type and period. Failed attempts are not limited, so each one keeps its row. The app also checks before sending, and Resend gets an idempotency key ([emails.md](emails.md#e3-weekly-summary)).
- The daily run also checks for an earlier successful `manual` send before sending ([BR-07](business-rules.md#br-07-no-double-send)).
- Manual sends have no unique index: a resend after a successful send is allowed when the user confirms it ([BR-07](business-rules.md#br-07-no-double-send), [spec 09](../specs/09-manual-send.md)). The idempotency of a manual send is Resend's key, not the database's ([emails.md](emails.md#e1-manual-greeting)).
- Although the daily email is one per run, `email_log` has one row per covered client, to prevent duplicates and to show history per client.

## Rules
- A client has one internal company (required) and optionally one client company.
- Templates belong to the internal company, not to the client company.
- Business day = Monday to Friday whose date is not in `holidays`, any kind ([BR-01](business-rules.md#br-01-business-day)).
- A company with active clients cannot be deactivated without reassigning them ([BR-12](business-rules.md#br-12-company-deactivation)). The deactivate actions count the active clients and refuse with that count (spec 04); the database does not block it, so the user gets the reason. Deleting is not blocked by this rule (see [Company deletion](#company-deletion-spec-05)).
- `updated_at` is maintained by a trigger.

## Templates (spec 06)
- `templates` has one active row per company and audience at most, enforced by the partial unique index `templates_active_uniq` ([BR-14](business-rules.md#br-14-one-active-template-per-company-and-audience)). Inactive rows have no limit.
- `create_template(p_internal_company_id, p_name, p_audience, p_background_path, p_replace_id default null)` inserts an active template. With `p_replace_id`, it first deactivates that template, but only when it has the same company and audience.
- `activate_template(p_id, p_replace_id default null)` activates an existing template under the same rule, and returns `false` when `p_id` does not exist.
- Both are `security invoker` with `search_path = ''`. Execute is revoked from `public` and `anon` and granted to `authenticated` only. A second active template without `p_replace_id` fails with error `23505`, and nothing changes.
- The background bucket is private, allows only PNG and JPG, and has a 4 MB limit (`file_size_limit 4194304`).

## Send log and settings (spec 09)
- `email_log` has one row per send attempt, successful or failed. `type` is `email_type` (`manual`, `daily`, `weekly`, `monthly`) and `status` is `send_status` (`sent`, `failed`). `provider_id` is the Resend message id, and `error` is Resend's `name: message`. Only `insertEmailLog` writes it, with the service role key.
- `settings` is a single row (`id = 1`). Without a row there is no recipient yet, and the greeting page asks to set one in Ajustes.
- Privileges: `authenticated` reads `email_log`, and reads, inserts and updates `settings`; it has no delete on `settings` and cannot write the log. `service_role` reads and inserts into `email_log` and reads `settings`. `anon` has nothing. The migration first revokes all privileges from the three roles, because the Supabase defaults include `TRUNCATE`, which skips RLS and could empty the log.
- The scheduled task has no user session, so it reads with `service_role`. The migration of [spec 10](../specs/10-summaries.md) grants it `select` on `clients`, `internal_companies`, `client_companies` and `templates`. It does not revoke anything: where Supabase gives the role more privileges by default, as in the local database, it keeps them.
- Weekly and monthly rows have `period_start` and no client or target date.
- Policies: `email_log_select` for `authenticated`, and `settings_select`, `settings_insert` and `settings_update` for `authenticated`. `email_log` has no insert, update or delete policy.
- Deleting a client, with a plain `delete` or through the functions of [Company deletion](#company-deletion-spec-05), deletes its `email_log` rows by cascade.
- The idempotency key of a manual send is not stored in the database: the app sends it to Resend (`manual/<clientId>/<targetDate>/<sentCount>/<sha256>`), which keeps it for 24 hours.

## Holidays (spec 12)
- `holidays` has one row per date, so a date has at most one holiday ([BR-02](business-rules.md#br-02-holidays)). A range of dates is stored as one row per day. `kind` is `official` or `company`.
- Policies: `holidays_select`, `holidays_insert`, `holidays_update` and `holidays_delete`, all for `authenticated`. Privileges: `select`, `insert`, `update` and `delete` for `authenticated`; `anon` has none.
- The migration `20261230120000_holidays.sql` inserts the seven official holidays of 2027. `supabase/seed.sql` adds two company holidays of 2027 (Viernes Santo and Día de Muertos).
- The official holidays of other years are not in a migration. `insertHolidays` loads them with the "Cargar feriados oficiales" button, under the user's session, as an upsert with `ignoreDuplicates` on `date`: a date that already has a holiday keeps its row. The button works only for the current year or a later one, and only while the year has no official holidays.
- `updateHoliday` and `removeHoliday` change one row by its date. Moving a holiday to a date that already has one fails with `23505` and changes nothing.

## Company deletion (spec 05)
- `delete_client_company(p_id uuid)` deletes a client company and every client that points to it, active and inactive, in one transaction. It returns the number of clients deleted, or `null` when the company does not exist.
- `delete_internal_company(p_id uuid)` also deletes the company's templates, active and inactive. It returns one row with `deleted_clients` and `background_paths` (the `background_path` of each deleted template), or no rows when the company does not exist. The app removes those files after the transaction (spec 06, [Files in Storage](architecture.md#4-cross-cutting-rules)). The function was re-created in migration `20261222120100_company_deletion_templates.sql`, which also reapplies its grants.
- Both are `security invoker` with `search_path = ''`, so RLS and table privileges apply to the caller. Execute is revoked from `public` and `anon` and granted to `authenticated` (migration `20261221120000_company_deletion.sql`).
- The foreign keys from `clients` to both companies have no `on delete cascade`: a plain `delete` of a company with clients fails with a foreign key error, so the cascade only happens through these functions.

## Row Level Security
- RLS enabled on every table.
- Authenticated users can read and write the tables of the MVP (no roles); `email_log` is read-only for them, and `settings` has no delete ([spec 09](../specs/09-manual-send.md)).
- `internal_companies` has `select`, `insert`, `update` and `delete` policies for `authenticated` (spec 02). The app deactivates rows by default. Physical deletion (spec 05) removes a client with a plain `delete` on its row, and a company through the functions in [Company deletion](#company-deletion-spec-05) ([BR-13](business-rules.md#br-13-soft-delete)).
- `client_companies` has the same four policies for `authenticated` (spec 03).
- `templates` has the same four policies for `authenticated` (spec 06). Its background files are in the private bucket `template-backgrounds`: `storage.objects` gives `authenticated` `select`, `insert` and `delete` on that bucket only, with no `update`, and nothing for `anon`.
- `clients` has the same four policies for `authenticated` (spec 04).
- `holidays` has the same four policies for `authenticated` (spec 12).
- Anonymous users have no access.
- RLS does not replace table privileges. Every migration that creates a table also grants `select`, `insert`, `update` and `delete` to `authenticated` and revokes everything from `anon`: production does not grant them by default, and without the grant the app fails with `permission denied` (spec 02 fix, migration `20261211185211_internal_companies_grants.sql`). `client_companies` (spec 03) grants them in its own migration, `20261211200000_client_companies.sql`. `clients` (spec 04) grants them in `20261211210000_clients.sql`, and `templates` (spec 06) in `20261222120000_templates.sql`, and `holidays` (spec 12) in `20261230120000_holidays.sql`.
- Scheduled jobs and email sending use the service role key, only in server code.

## Migrations and seed data
- The schema changes only through migrations in `supabase/migrations/` (Supabase CLI), never by hand in production.
- Every spec that changes the schema updates this document (and its Spanish copy) in the same change.
- `supabase/seed.sql` holds fake data only, never real client data. The official holidays of 2027 come from migration `20261230120000_holidays.sql`; later years are loaded from the app with a button, not by a migration (spec 12).

## Open questions
- **Stage 5:** if the Excel file has rows without a birth year, either `birth_date` stores a placeholder year or the schema changes to `birth_month` + `birth_day` + optional `birth_year`.
