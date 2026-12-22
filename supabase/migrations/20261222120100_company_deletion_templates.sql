-- Deleting an internal company also deletes its greeting templates (SPEC 06).
-- The function now returns the background paths of the deleted templates, so
-- the caller can remove their files from Storage after the rows are gone.
-- The return type changes, so the function is dropped and created again, and
-- its execute grants are applied again. It runs in one transaction, as before.

drop function public.delete_internal_company(uuid);

-- Deletes an internal company, its clients and its templates.
-- Returns one row with the number of clients deleted and the background paths
-- of the templates deleted, or no rows when the company does not exist.
create function public.delete_internal_company(p_id uuid)
returns table (deleted_clients integer, background_paths text[])
language plpgsql security invoker set search_path = '' as $$
declare
  removed_clients integer;
  removed_paths text[];
begin
  delete from public.clients where internal_company_id = p_id;
  get diagnostics removed_clients = row_count;

  with removed as (
    delete from public.templates where internal_company_id = p_id
    returning background_path
  )
  select coalesce(array_agg(background_path), '{}') into removed_paths from removed;

  delete from public.internal_companies where id = p_id;
  if not found then
    return;
  end if;

  return query select removed_clients, removed_paths;
end $$;

-- Only signed-in users can run it; PostgreSQL grants execute to public by default.
revoke execute on function public.delete_internal_company(uuid) from public, anon;
grant execute on function public.delete_internal_company(uuid) to authenticated;
