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
  'admin@example.com',
  extensions.crypt('password123', extensions.gen_salt('bf')),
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
