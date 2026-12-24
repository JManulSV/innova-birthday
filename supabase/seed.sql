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
