-- Local development seed (spec 01). Fake data only: never put real people here.
-- Creates the test user admin@example.com / password123, already confirmed.
-- Applied by `npm run db:start` (first run) and `npm run db:reset`.

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  -- Supabase Auth expects these tokens as empty strings, not NULL.
  confirmation_token,
  recovery_token,
  email_change,
  email_change_token_new
) values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111',
  'authenticated',
  'authenticated',
  'admin@test.com',
  extensions.crypt('12345678', extensions.gen_salt('bf')),
  now(),
  '{"provider": "email", "providers": ["email"]}',
  '{}',
  now(),
  now(),
  '',
  '',
  '',
  ''
);

insert into auth.identities (
  id,
  user_id,
  provider_id,
  provider,
  identity_data,
  last_sign_in_at,
  created_at,
  updated_at
) values (
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  'email',
  '{"sub": "11111111-1111-1111-1111-111111111111", "email": "admin@example.com", "email_verified": true}',
  now(),
  now(),
  now()
);

-- Fake internal companies (SPEC 02): "Empresa interna 01" to "30".
-- 28 are active; 29 and 30 are inactive, to check the status filter.
insert into internal_companies (name, active)
select 'Empresa interna ' || lpad(n::text, 2, '0'), n <= 28
from generate_series(1, 30) as n;

-- Fake client companies (SPEC 03): "Empresa cliente 01" to "30".
-- 28 are active; 29 and 30 are inactive. Every fifth one (05, 10, ... 30) has
-- a note; the others have no note (null, never '').
insert into client_companies (name, notes, active)
select
  'Empresa cliente ' || lpad(n::text, 2, '0'),
  case when n % 5 = 0 then 'Nota de prueba.' else null end,
  n <= 28
from generate_series(1, 30) as n;

-- Fake clients (SPEC 04): "Cliente de prueba 01" to "40". Fake names, emails
-- and phones only. Client n is born on the 15th of month ((n - 1) mod 12) + 1
-- in year 1975 + n, except client 14, born on 1992-02-29 (leap day).
-- Odd n belongs to "Empresa interna 01", even n to "02". Multiples of 3 have no
-- client company; other odd n belong to "Empresa cliente 01", even n to "02".
-- Gender cycles by n mod 3: 1 female, 2 male, 0 unspecified. Clients 39 and 40
-- are inactive. Every fifth client (05, 10, ... 40) has a note.
insert into clients (
  full_name,
  email,
  phone,
  birth_date,
  gender,
  internal_company_id,
  client_company_id,
  notes,
  active
)
select
  'Cliente de prueba ' || lpad(n::text, 2, '0'),
  'cliente' || lpad(n::text, 2, '0') || '@example.com',
  '+52 555 000 ' || lpad(n::text, 2, '0'),
  case
    when n = 14 then date '1992-02-29'
    else make_date(1975 + n, ((n - 1) % 12) + 1, 15)
  end,
  (case n % 3 when 1 then 'female' when 2 then 'male' else 'unspecified' end)::gender,
  (select id from internal_companies
    where name = 'Empresa interna ' || case when n % 2 = 1 then '01' else '02' end),
  case
    when n % 3 = 0 then null
    else (select id from client_companies
      where name = 'Empresa cliente ' || case when n % 2 = 1 then '01' else '02' end)
  end,
  case when n % 5 = 0 then 'Nota de prueba.' else null end,
  n <= 38
from generate_series(1, 40) as n;

-- Recipient of the greeting emails (SPEC 09). Fake address: change it in Ajustes.
insert into settings (notify_email) values ('destinatario@example.com');

-- Fake send log (SPEC 11): 30 rows, enough for two pages in Historial. Only
-- test clients and the test recipient. Manual rows use clients 01 to 22 with
-- their birthday month and day 15; summaries have no client. The 14 failed rows
-- cover each cause of the table in spec 11, plus one unknown error. Client 17
-- has a failed attempt and then a successful one. Dates are before December 2026.
insert into email_log (type, client_id, target_date, period_start, recipient, status, provider_id, error, sent_at)
select
  v.kind::email_type,
  c.id,
  v.target_date::date,
  v.period_start::date,
  'destinatario@example.com',
  v.status::send_status,
  v.provider_id,
  v.error,
  v.sent_at::timestamptz
from (values
  ('manual', 'Cliente de prueba 01', '2026-01-15', null, 'failed', null, 'validation_error: You can only send testing emails to your own email address.', '2026-01-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 02', '2026-02-15', null, 'failed', null, 'validation_error: API key is invalid.', '2026-02-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 03', '2026-03-15', null, 'failed', null, 'missing_api_key: Missing API key in the request.', '2026-03-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 04', '2026-04-15', null, 'failed', null, 'invalid_api_key: Invalid API key.', '2026-04-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 05', '2026-05-15', null, 'failed', null, 'restricted_api_key: This API key has restricted permissions.', '2026-05-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 06', '2026-06-15', null, 'failed', null, 'suspended_api_key: This API key is suspended.', '2026-06-15 14:00:00+00'),
  ('weekly', null, null, '2026-01-19', 'failed', null, 'daily_quota_exceeded: You have reached the daily sending limit.', '2026-01-19 17:00:00+00'),
  ('monthly', null, null, '2026-03-01', 'failed', null, 'monthly_quota_exceeded: You have reached the monthly sending limit.', '2026-03-01 17:00:00+00'),
  ('manual', 'Cliente de prueba 07', '2026-07-15', null, 'failed', null, 'rate_limit_exceeded: Too many requests.', '2026-07-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 08', '2026-08-15', null, 'failed', null, 'application_error: Unable to fetch data. The request could not be resolved.', '2026-08-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 10', '2026-10-15', null, 'failed', null, 'application_error: An unexpected error occurred.', '2026-10-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 11', '2026-11-15', null, 'failed', null, 'internal_server_error: An unexpected error occurred.', '2026-11-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 13', '2025-01-15', null, 'failed', null, 'service_unavailable: Service is temporarily unavailable.', '2025-01-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 15', '2025-03-15', null, 'failed', null, 'unexpected_new_error: Something new happened.', '2025-03-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 17', '2025-05-15', null, 'failed', null, 'rate_limit_exceeded: Too many requests.', '2025-05-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 17', '2025-05-15', null, 'sent', 'seed-manual-17', null, '2025-05-15 14:05:00+00'),
  ('manual', 'Cliente de prueba 18', '2025-06-15', null, 'sent', 'seed-manual-18', null, '2025-06-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 19', '2025-07-15', null, 'sent', 'seed-manual-19', null, '2025-07-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 20', '2025-08-15', null, 'sent', 'seed-manual-20', null, '2025-08-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 21', '2025-09-15', null, 'sent', 'seed-manual-21', null, '2025-09-15 14:00:00+00'),
  ('manual', 'Cliente de prueba 22', '2025-10-15', null, 'sent', 'seed-manual-22', null, '2025-10-15 14:00:00+00'),
  ('weekly', null, null, '2026-01-05', 'sent', 'seed-weekly-01', null, '2026-01-05 17:00:00+00'),
  ('weekly', null, null, '2026-01-12', 'sent', 'seed-weekly-02', null, '2026-01-12 17:00:00+00'),
  ('weekly', null, null, '2026-01-26', 'sent', 'seed-weekly-03', null, '2026-01-26 17:00:00+00'),
  ('weekly', null, null, '2026-02-02', 'sent', 'seed-weekly-04', null, '2026-02-02 17:00:00+00'),
  ('monthly', null, null, '2026-02-01', 'sent', 'seed-monthly-01', null, '2026-02-01 17:00:00+00'),
  ('monthly', null, null, '2026-04-01', 'sent', 'seed-monthly-02', null, '2026-04-01 17:00:00+00'),
  ('monthly', null, null, '2026-05-01', 'sent', 'seed-monthly-03', null, '2026-05-01 17:00:00+00'),
  ('monthly', null, null, '2026-06-01', 'sent', 'seed-monthly-04', null, '2026-06-01 17:00:00+00'),
  ('monthly', null, null, '2026-07-01', 'sent', 'seed-monthly-05', null, '2026-07-01 17:00:00+00')
) as v(kind, client_name, target_date, period_start, status, provider_id, error, sent_at)
left join clients c on c.full_name = v.client_name;

-- Company holidays (SPEC 12): two 2027 dates to check the list and the
-- Cumpleaños label. Official holidays come from the migration.
insert into holidays (date, name, kind) values
  ('2027-03-26', 'Viernes Santo', 'company'),
  ('2027-11-02', 'Día de Muertos', 'company');
