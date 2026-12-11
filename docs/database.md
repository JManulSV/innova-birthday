**English** · [Español](es/database.md)

# InnovaBirthday: Database (v0.8)

Derived from [product-spec.md](product-spec.md) v0.7. Before v0.5 this was section 2 of the technical plan (`plan-tecnico.md` v0.4). This document describes the target schema; the real schema is created step by step through migrations in the specs that need it.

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
    audience audience
    text background_path
    jsonb config
    boolean active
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
  full_name text not null,
  email text,
  phone text,
  birth_date date not null,                -- see open question on rows without a year
  gender gender not null default 'unspecified',
  internal_company_id uuid not null references internal_companies(id),
  client_company_id uuid references client_companies(id),   -- optional
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_birthday_idx
  on clients ((extract(month from birth_date)), (extract(day from birth_date)));

create table templates (                   -- config detail defined in Stage 2
  id uuid primary key default gen_random_uuid(),
  internal_company_id uuid not null references internal_companies(id),
  name text not null,
  audience audience not null,
  background_path text not null,           -- Supabase Storage path
  width int not null default 1080,
  height int not null default 1080,
  config jsonb not null,
  active boolean not null default true
);
create unique index templates_active_uniq
  on templates (internal_company_id, audience) where active;

create table holidays (                    -- editable holiday calendar
  date date primary key,
  name text not null,
  kind holiday_kind not null default 'company',
  created_at timestamptz not null default now()
);

create table email_log (
  id uuid primary key default gen_random_uuid(),
  type email_type not null,
  client_id uuid references clients(id),   -- manual and daily
  target_date date,                        -- manual and daily: the covered birthday date, in its own year (BR-04)
  period_start date,                       -- weekly (Monday) and monthly (day 1)
  recipient text not null,
  status send_status not null,
  provider_id text,                        -- Resend message id
  error text,
  sent_at timestamptz not null default now()
);

create table settings (                    -- single row
  id int primary key default 1 check (id = 1),
  notify_email text not null,
  updated_at timestamptz not null default now()
);
```

## Idempotency
```sql
create unique index email_log_summary_uniq
  on email_log (type, period_start) where type in ('weekly','monthly') and status = 'sent';
create unique index email_log_daily_uniq
  on email_log (client_id, target_date) where type = 'daily' and status = 'sent';
```
- The daily run also checks for an earlier successful `manual` send before sending ([BR-07](business-rules.md#br-07-no-double-send)).
- **Open (Stage 3):** if manual resends are not allowed, the second index becomes `where type in ('manual','daily') and status = 'sent'`.
- Although the daily email is one per run, `email_log` has one row per covered client, to prevent duplicates and to show history per client.

## Rules
- A client has one internal company (required) and optionally one client company.
- Templates belong to the internal company, not to the client company.
- Business day = Monday to Friday whose date is not in `holidays`, any kind ([BR-01](business-rules.md#br-01-business-day)).
- A company with active clients cannot be deleted or deactivated without reassigning them ([BR-12](business-rules.md#br-12-company-deactivation)).
- `updated_at` is maintained by a trigger.

## Row Level Security
- RLS enabled on every table.
- Authenticated users can read and write every table (no roles in the MVP); `email_log` is read-only for them.
- `internal_companies` has `select`, `insert`, `update` and `delete` policies for `authenticated` (spec 02). The app never deletes rows: it deactivates them ([BR-13](business-rules.md#br-13-soft-delete)).
- `client_companies` has the same four policies for `authenticated` (spec 03).
- Anonymous users have no access.
- RLS does not replace table privileges. Every migration that creates a table also grants `select`, `insert`, `update` and `delete` to `authenticated` and revokes everything from `anon`: production does not grant them by default, and without the grant the app fails with `permission denied` (spec 02 fix, migration `20261211185211_internal_companies_grants.sql`). `client_companies` (spec 03) grants them in its own migration, `20261211200000_client_companies.sql`.
- Scheduled jobs and email sending use the service role key, only in server code.

## Migrations and seed data
- The schema changes only through migrations in `supabase/migrations/` (Supabase CLI), never by hand in production.
- Every spec that changes the schema updates this document (and its Spanish copy) in the same change.
- `supabase/seed.sql` holds fake data only, never real client data. Official holidays are loaded by a migration or seed per year.

## Open questions
- **Stage 3:** manual resends (see Idempotency).
- **Stage 5:** if the Excel file has rows without a birth year, either `birth_date` stores a placeholder year or the schema changes to `birth_month` + `birth_day` + optional `birth_year`.
