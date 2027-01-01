-- Document revisions remain readable to workspace members. Only the original
-- author can change the editing mode, which is stored on the root document.
begin;

create schema if not exists private;

create or replace function private.enforce_document_editing()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  root_id uuid;
  root_document public.entries%rowtype;
begin
  if new.kind <> 'document' then return new; end if;
  if new.created_by is distinct from auth.uid() or not public.is_member(new.workspace_id) then
    raise exception 'Document write is not allowed' using errcode = '42501';
  end if;

  root_id := coalesce(nullif(new.data->>'parent', '')::uuid, new.id);
  new.data := new.data - 'editingAllowed';
  if root_id = new.id then return new; end if;

  select * into root_document from public.entries
  where id = root_id and workspace_id = new.workspace_id and kind = 'document'
    and coalesce(nullif(data->>'parent', ''), id::text) = id::text
  for share;

  if not found or (root_document.created_by <> auth.uid()
    and root_document.data->>'editingAllowed' is distinct from 'true') then
    raise exception 'Document editing is not allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_document_editing() from public, anon, authenticated;

drop trigger if exists enforce_document_editing on public.entries;
create trigger enforce_document_editing before insert on public.entries
for each row execute function private.enforce_document_editing();

drop policy if exists document_revisions_are_retained on public.entries;
create policy document_revisions_are_retained on public.entries as restrictive
for delete to authenticated using (kind <> 'document');

create or replace function public.set_document_editing(root_id uuid, allow_editing boolean)
returns public.entries language plpgsql security definer set search_path = '' as $$
declare
  updated public.entries%rowtype;
begin
  update public.entries
  set data = jsonb_set(data, '{editingAllowed}', to_jsonb(coalesce(allow_editing, false)::text))
  where id = root_id and kind = 'document' and created_by = auth.uid()
    and coalesce(nullif(data->>'parent', ''), id::text) = id::text
    and public.is_member(workspace_id)
  returning * into updated;

  if not found then
    raise exception 'Only the document author can change editing access' using errcode = '42501';
  end if;
  return updated;
end;
$$;

revoke all on function public.set_document_editing(uuid, boolean) from public, anon, authenticated;
grant execute on function public.set_document_editing(uuid, boolean) to authenticated;

commit;
