-- Physical deletion of companies together with their clients (SPEC 05).
-- Each function runs in one transaction: if any delete fails, nothing is
-- deleted. security invoker keeps RLS and the table privileges in force, and
-- search_path is empty so every name is schema-qualified.
-- Deleting a company removes its clients (active and inactive). The foreign
-- keys from clients keep blocking a plain delete of a company with clients.

-- Deletes an internal company and all of its clients.
-- Returns the number of clients deleted, or null when the company does not exist.
create function public.delete_internal_company(p_id uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  deleted_clients integer;
begin
  delete from public.clients where internal_company_id = p_id;
  get diagnostics deleted_clients = row_count;
  delete from public.internal_companies where id = p_id;
  if not found then
    return null;
  end if;
  return deleted_clients;
end $$;

-- Deletes a client company and the clients that belong to it.
-- Returns the number of clients deleted, or null when the company does not exist.
create function public.delete_client_company(p_id uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  deleted_clients integer;
begin
  delete from public.clients where client_company_id = p_id;
  get diagnostics deleted_clients = row_count;
  delete from public.client_companies where id = p_id;
  if not found then
    return null;
  end if;
  return deleted_clients;
end $$;

-- Only signed-in users can run them; PostgreSQL grants execute to public by default.
revoke execute on function public.delete_internal_company(uuid) from public, anon;
revoke execute on function public.delete_client_company(uuid) from public, anon;
grant execute on function public.delete_internal_company(uuid) to authenticated;
grant execute on function public.delete_client_company(uuid) to authenticated;
