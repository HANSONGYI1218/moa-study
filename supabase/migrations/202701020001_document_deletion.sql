begin;

create or replace function public.delete_document(wid uuid, root_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Serialize with revision inserts, which take a shared lock on the root.
  perform 1 from public.entries
  where id = root_id and workspace_id = wid and kind = 'document'
    and coalesce(nullif(data->>'parent', ''), id::text) = id::text
    and created_by = auth.uid() and public.is_member(wid)
  for update;

  if not found then
    raise exception 'Only the original document author can delete it' using errcode = '42501';
  end if;

  -- The app stores documentIds as a serialized JSON array inside data.
  update public.entries
  set data = jsonb_set(data, '{documentIds}', to_jsonb((((data->>'documentIds')::jsonb) - root_id::text)::text))
  where workspace_id = wid and kind = 'job'
    and case when (data->>'documentIds') is json array
      then (data->>'documentIds')::jsonb ? root_id::text
      else false
    end;

  delete from public.entries
  where workspace_id = wid and kind = 'document'
    and (id = root_id or data->>'parent' = root_id::text);
end;
$$;

revoke all on function public.delete_document(uuid, uuid) from public, anon, authenticated;
grant execute on function public.delete_document(uuid, uuid) to authenticated;

commit;
