-- Clients: the people the greetings are for (see docs/database.md).
-- Each client has one internal company and at most one client company
-- (SPEC 04). Empty optional values are stored as null, never as '', so the
-- checks reject ''. birth_month is stored so the list can filter by month
-- with a plain equality (PostgREST cannot filter on extract()).
-- RLS and table privileges are created in this same migration: production
-- does not grant them by default (see the SPEC 02 grants fix).

create type gender as enum ('female', 'male', 'unspecified');

create table clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 100),
  email text check (email is null or char_length(email) between 1 and 254),
  phone text check (phone is null or phone ~ '^[0-9 +()-]{1,20}$'),
  birth_date date not null check (birth_date >= date '1900-01-01'),
  birth_month smallint generated always as (extract(month from birth_date)::smallint) stored,
  gender gender not null default 'unspecified',
  internal_company_id uuid not null references internal_companies(id),
  client_company_id uuid references client_companies(id),
  notes text check (notes is null or char_length(notes) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Expression index for the birthday lookups of later stages (month and day).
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

-- RLS: authenticated users read and write; anon has no policy, so no access.
alter table clients enable row level security;

create policy clients_select on clients
  for select to authenticated using (true);

create policy clients_insert on clients
  for insert to authenticated with check (true);

create policy clients_update on clients
  for update to authenticated using (true) with check (true);

create policy clients_delete on clients
  for delete to authenticated using (true);

-- Table privileges: RLS alone is not enough, the role must also have the privilege.
grant select, insert, update, delete on public.clients to authenticated;
revoke all on public.clients from anon;
