-- Holiday calendar (SPEC 12).
-- One row per date: official holidays (mandatory rest days of the Ley Federal
-- del Trabajo) and company holidays. The date is the primary key, so a date has
-- at most one holiday (BR-02). Ranges are stored as one row per day.
-- RLS, table privileges and the 2027 official holidays are created in this same
-- migration, as in the templates table (SPEC 06).

create type holiday_kind as enum ('official', 'company');

create table holidays (
  date date primary key check (date between date '2000-01-01' and date '2100-12-31'),
  name text not null check (char_length(name) between 1 and 100),
  kind holiday_kind not null default 'company',
  created_at timestamptz not null default now()
);

-- RLS: authenticated users read and write; anon has no policy, so no access.
alter table holidays enable row level security;

create policy holidays_select on holidays
  for select to authenticated using (true);

create policy holidays_insert on holidays
  for insert to authenticated with check (true);

create policy holidays_update on holidays
  for update to authenticated using (true) with check (true);

create policy holidays_delete on holidays
  for delete to authenticated using (true);

-- Table privileges: RLS alone is not enough, the role must also have the privilege.
grant select, insert, update, delete on public.holidays to authenticated;
revoke all on public.holidays from anon;

-- Official holidays of 2027. Other years are loaded from the app (spec 12).
insert into holidays (date, name, kind) values
  ('2027-01-01', 'Año Nuevo', 'official'),
  ('2027-02-01', 'Día de la Constitución', 'official'),
  ('2027-03-15', 'Natalicio de Benito Juárez', 'official'),
  ('2027-05-01', 'Día del Trabajo', 'official'),
  ('2027-09-16', 'Día de la Independencia', 'official'),
  ('2027-11-15', 'Día de la Revolución', 'official'),
  ('2027-12-25', 'Navidad', 'official');
