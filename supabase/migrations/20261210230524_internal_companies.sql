-- Internal companies: our own companies (see docs/database.md).
-- Names are unique case-insensitively, counting inactive rows, so an inactive
-- company is reactivated instead of being created again (SPEC 02).

create table internal_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index internal_companies_name_uniq
  on internal_companies (lower(name));

-- RLS: authenticated users read and write; anon has no policy, so no access.
alter table internal_companies enable row level security;

create policy internal_companies_select on internal_companies
  for select to authenticated using (true);

create policy internal_companies_insert on internal_companies
  for insert to authenticated with check (true);

create policy internal_companies_update on internal_companies
  for update to authenticated using (true) with check (true);

create policy internal_companies_delete on internal_companies
  for delete to authenticated using (true);
