-- Greeting templates of each internal company (SPEC 06).
-- A template is a background image stored in the private bucket
-- template-backgrounds. At most one template is active per internal company
-- and audience: the partial unique index enforces it, and the two functions
-- below replace the active one in a single transaction.
-- RLS, table privileges and Storage policies are created in this same
-- migration, as in the clients table (SPEC 04).

create type audience as enum ('female', 'male', 'universal');

create table templates (
  id uuid primary key default gen_random_uuid(),
  internal_company_id uuid not null references internal_companies(id),
  name text not null check (char_length(name) between 1 and 100),
  audience audience not null,
  -- Object name in the template-backgrounds bucket. Never overwritten.
  background_path text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- At most one active template per internal company and audience.
-- Inactive templates are not limited.
create unique index templates_active_uniq
  on templates (internal_company_id, audience) where active;

-- RLS: authenticated users read and write; anon has no policy, so no access.
alter table templates enable row level security;

create policy templates_select on templates
  for select to authenticated using (true);

create policy templates_insert on templates
  for insert to authenticated with check (true);

create policy templates_update on templates
  for update to authenticated using (true) with check (true);

create policy templates_delete on templates
  for delete to authenticated using (true);

-- Table privileges: RLS alone is not enough, the role must also have the privilege.
grant select, insert, update, delete on public.templates to authenticated;
revoke all on public.templates from anon;

-- Private bucket for the backgrounds. The size and type limits are enforced
-- by Storage too, as a second check after the server validation.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('template-backgrounds', 'template-backgrounds', false, 4194304,
        array['image/png', 'image/jpeg']);

-- Signed-in users can read, upload and remove backgrounds. There is no
-- update policy (objects are never overwritten) and anon has no policy.
create policy template_backgrounds_select on storage.objects
  for select to authenticated using (bucket_id = 'template-backgrounds');

create policy template_backgrounds_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'template-backgrounds');

create policy template_backgrounds_delete on storage.objects
  for delete to authenticated using (bucket_id = 'template-backgrounds');

-- Inserts an active template. When p_replace_id is given, that template is
-- deactivated first, but only if it belongs to the same company and audience.
-- If another template is still active, the unique index raises 23505 and the
-- whole transaction (including the deactivation) is rolled back.
-- security invoker keeps RLS and the table privileges in force; search_path
-- is empty so every name is schema-qualified.
create function public.create_template(
  p_internal_company_id uuid,
  p_name text,
  p_audience public.audience,
  p_background_path text,
  p_replace_id uuid default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_id uuid;
begin
  if p_replace_id is not null then
    update public.templates set active = false
      where id = p_replace_id
        and internal_company_id = p_internal_company_id
        and audience = p_audience;
  end if;

  insert into public.templates (internal_company_id, name, audience, background_path)
    values (p_internal_company_id, p_name, p_audience, p_background_path)
    returning id into new_id;

  return new_id;
end $$;

-- Activates a template. When p_replace_id is given, that template is
-- deactivated first, under the same company and audience condition.
-- Returns false when p_id does not exist (or RLS hides it).
create function public.activate_template(p_id uuid, p_replace_id uuid default null)
returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  target record;
begin
  select internal_company_id, audience into target
    from public.templates where id = p_id;
  if not found then
    return false;
  end if;

  if p_replace_id is not null then
    update public.templates set active = false
      where id = p_replace_id
        and internal_company_id = target.internal_company_id
        and audience = target.audience;
  end if;

  update public.templates set active = true where id = p_id;
  return true;
end $$;

-- Only signed-in users can run them; PostgreSQL grants execute to public by default.
revoke execute on function public.create_template(uuid, text, public.audience, text, uuid) from public, anon;
revoke execute on function public.activate_template(uuid, uuid) from public, anon;
grant execute on function public.create_template(uuid, text, public.audience, text, uuid) to authenticated;
grant execute on function public.activate_template(uuid, uuid) to authenticated;
