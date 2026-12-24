-- Send history and recipient setting (SPEC 09).
-- email_log has one row per send attempt, successful or failed. Only the
-- server writes it, with the service role, so nobody can alter the history
-- from the browser. settings is a single row with the internal recipient.
-- RLS and table privileges are created in this same migration: production
-- does not grant them by default (see the SPEC 02 grants fix).

create type email_type as enum ('manual', 'daily', 'weekly', 'monthly');
create type send_status as enum ('sent', 'failed');

create table email_log (
  id uuid primary key default gen_random_uuid(),
  type email_type not null,
  client_id uuid references clients(id) on delete cascade,
  target_date date,                         -- the birthday, in its own year (BR-04)
  recipient text not null,
  status send_status not null,
  provider_id text,                         -- Resend message id
  error text,
  sent_at timestamptz not null default now(),
  check (type not in ('manual', 'daily') or (client_id is not null and target_date is not null))
);

create index email_log_target_idx on email_log (target_date, client_id);

create table settings (                     -- single row; no row means "no recipient yet"
  id int primary key default 1 check (id = 1),
  notify_email text not null check (char_length(notify_email) between 3 and 254),
  updated_at timestamptz not null default now()
);

create trigger settings_set_updated_at before update on settings
  for each row execute function set_updated_at();

-- RLS. email_log: signed-in users read it; there is no insert, update or
-- delete policy, so only the service role writes it. settings: signed-in
-- users read, create and change the single row; there is no delete policy.
-- anon has no policy on either table.
alter table email_log enable row level security;
alter table settings enable row level security;

create policy email_log_select on email_log
  for select to authenticated using (true);

create policy settings_select on settings
  for select to authenticated using (true);

create policy settings_insert on settings
  for insert to authenticated with check (true);

create policy settings_update on settings
  for update to authenticated using (true) with check (true);

-- Table privileges: RLS alone is not enough, the role must also have the privilege.
-- service_role skips RLS but still needs the privileges.
-- New tables can come with default grants (Supabase gives these roles most
-- privileges, TRUNCATE included, and TRUNCATE skips RLS). So every role starts
-- from "revoke all" and receives only the privileges of the table.
revoke all on public.email_log from anon, authenticated, service_role;
grant select on public.email_log to authenticated;
grant select, insert on public.email_log to service_role;

revoke all on public.settings from anon, authenticated, service_role;
grant select, insert, update on public.settings to authenticated;
grant select on public.settings to service_role;
