-- Client companies: the companies that clients belong to (see docs/database.md).
-- Names are unique case-insensitively, counting inactive rows, so an inactive
-- company is reactivated instead of being created again (SPEC 03). Notes are
-- optional; an empty value is stored as null, never as '' (SPEC 03).
-- RLS and table privileges are created in this same migration: production
-- does not grant them by default (see the SPEC 02 grants fix).

create table client_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  notes text check (notes is null or char_length(notes) between 1 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index client_companies_name_uniq
  on client_companies (lower(name));

-- RLS: authenticated users read and write; anon has no policy, so no access.
alter table client_companies enable row level security;

create policy client_companies_select on client_companies
  for select to authenticated using (true);

create policy client_companies_insert on client_companies
  for insert to authenticated with check (true);

create policy client_companies_update on client_companies
  for update to authenticated using (true) with check (true);

create policy client_companies_delete on client_companies
  for delete to authenticated using (true);

-- Table privileges: RLS alone is not enough, the role must also have the privilege.
grant select, insert, update, delete on public.client_companies to authenticated;
revoke all on public.client_companies from anon;
