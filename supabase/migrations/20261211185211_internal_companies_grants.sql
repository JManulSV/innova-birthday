-- Table privileges for internal_companies (SPEC 02).
-- RLS alone is not enough: the role must also have the privilege. New tables
-- in production do not receive default grants, so the first migration (which
-- only created the table and its RLS policies) gave `authenticated` no access
-- and the app failed with "permission denied for table internal_companies".
-- Grant the four operations to signed-in users, and no privilege to anon.

grant select, insert, update, delete on public.internal_companies to authenticated;
revoke all on public.internal_companies from anon;
