-- Run once in a NEW Supabase project's SQL editor.
create table public.workspaces(id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 1 and 100), owner_id uuid not null references auth.users(id), invite_code uuid not null default gen_random_uuid(), created_at timestamptz not null default now());
create table public.members(workspace_id uuid references public.workspaces(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade, primary key(workspace_id,user_id));
create table public.entries(id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces(id) on delete cascade, kind text not null check(kind in ('job','event','resource','document','message','scrum','task','attachment')), title text not null check(length(title) between 1 and 10000), data jsonb not null default '{}' check(octet_length(data::text)<200000), created_by uuid not null default auth.uid() references auth.users(id), created_at timestamptz not null default now());
create index on public.entries(workspace_id,kind,created_at);
create function public.is_member(wid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.members where workspace_id=wid and user_id=auth.uid()) $$;
revoke all on function public.is_member(uuid) from public;
grant execute on function public.is_member(uuid) to authenticated;
alter table public.workspaces enable row level security;
alter table public.members enable row level security;
alter table public.entries enable row level security;
create policy workspace_read on public.workspaces for select to authenticated using(public.is_member(id));
create policy members_read on public.members for select to authenticated using(public.is_member(workspace_id));
create policy entries_read on public.entries for select to authenticated using(public.is_member(workspace_id));
create policy entries_insert on public.entries for insert to authenticated with check(public.is_member(workspace_id) and created_by=auth.uid());
create policy entries_update on public.entries for update to authenticated using(public.is_member(workspace_id) and created_by=auth.uid() and kind not in ('document','attachment')) with check(public.is_member(workspace_id) and created_by=auth.uid() and kind not in ('document','attachment'));
create policy entries_delete on public.entries for delete to authenticated using(public.is_member(workspace_id) and created_by=auth.uid());
create function public.create_study(study_name text) returns uuid language plpgsql security definer set search_path=public as $$ declare wid uuid; begin if auth.uid() is null then raise exception 'Sign in first'; end if; insert into workspaces(name,owner_id) values(trim(study_name),auth.uid()) returning id into wid; insert into members values(wid,auth.uid()); return wid; end $$;
create function public.join_study(code uuid) returns uuid language plpgsql security definer set search_path=public as $$ declare wid uuid; begin if auth.uid() is null then raise exception 'Sign in first'; end if; select id into wid from workspaces where invite_code=code; if wid is null then raise exception 'Invalid invite code'; end if; insert into members values(wid,auth.uid()) on conflict do nothing; return wid; end $$;
create function public.rotate_invite(wid uuid) returns uuid language plpgsql security definer set search_path=public as $$ declare code uuid; begin update workspaces set invite_code=gen_random_uuid() where id=wid and owner_id=auth.uid() returning invite_code into code; if code is null then raise exception 'Only owner can rotate invite'; end if; return code; end $$;
revoke all on function public.create_study(text), public.join_study(uuid), public.rotate_invite(uuid) from public;
grant execute on function public.create_study(text), public.join_study(uuid), public.rotate_invite(uuid) to authenticated;
-- Private storage; the object prefix is workspace_id/user_id/random-id/filename.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('study-files','study-files',false,10485760,array['application/pdf','image/png','image/jpeg','text/plain','text/markdown','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation']);
create policy files_read on storage.objects for select to authenticated using(bucket_id='study-files' and public.is_member((storage.foldername(name))[1]::uuid));
create policy files_insert on storage.objects for insert to authenticated with check(bucket_id='study-files' and public.is_member((storage.foldername(name))[1]::uuid) and (storage.foldername(name))[2]=auth.uid()::text);
create policy files_delete on storage.objects for delete to authenticated using(bucket_id='study-files' and public.is_member((storage.foldername(name))[1]::uuid) and (storage.foldername(name))[2]=auth.uid()::text);
-- Persisted agent quota, shared across serverless instances.
create table public.agent_usage(user_id uuid references auth.users(id) on delete cascade, day date not null, count int not null default 0, last_call timestamptz, primary key(user_id,day));
alter table public.agent_usage enable row level security;
create function public.claim_agent_request(wid uuid) returns boolean language plpgsql security definer set search_path=public as $$ declare n int; begin if not public.is_member(wid) then return false; end if; insert into agent_usage(user_id,day,count,last_call) values(auth.uid(),current_date,1,now()) on conflict(user_id,day) do update set count=agent_usage.count+1,last_call=now() where agent_usage.count<10 and agent_usage.last_call<now()-interval '1 minute' returning count into n; return n is not null; end $$;
revoke all on function public.claim_agent_request(uuid) from public;
grant execute on function public.claim_agent_request(uuid) to authenticated;
alter publication supabase_realtime add table public.entries;

-- Shared resource categories and member profile display.
create table public.resource_categories (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (
    name = btrim(name) and char_length(name) between 1 and 40
    and lower(name) not in ('전체', '공통', 'aws saa', 'cka', '영어', '취업', '자료', '실습', '기타')
  ),
  primary key (workspace_id, name)
);
create unique index resource_categories_unique_name on public.resource_categories(workspace_id, lower(name));
alter table public.resource_categories enable row level security;
revoke all on public.resource_categories from anon, authenticated;
grant select, insert on public.resource_categories to authenticated;
create policy resource_categories_read on public.resource_categories
  for select to authenticated using (public.is_member(workspace_id));
create policy resource_categories_create on public.resource_categories
  for insert to authenticated with check (public.is_member(workspace_id));
alter publication supabase_realtime add table public.resource_categories;

create function public.study_member_profiles(wid uuid)
returns table (user_id uuid, display_name text, avatar_path text)
language sql stable security definer set search_path = '' as $$
  select m.user_id,
    coalesce(
      nullif(left(btrim(u.raw_user_meta_data->>'display_name'), 40), ''),
      nullif(split_part(u.email, '@', 1), ''),
      '스터디 멤버'
    ),
    case when starts_with(u.raw_user_meta_data->>'avatar_path', m.user_id::text || '/')
      then u.raw_user_meta_data->>'avatar_path' end
  from public.members m
  join auth.users u on u.id = m.user_id
  where m.workspace_id = wid and public.is_member(wid)
$$;
revoke all on function public.study_member_profiles(uuid) from public, anon;
grant execute on function public.study_member_profiles(uuid) to authenticated;

create function public.can_view_study_avatar(owner_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select owner_id = auth.uid()::text or exists (
    select 1
    from public.members member
    join public.members owner on member.workspace_id = owner.workspace_id
    where member.user_id = auth.uid() and owner.user_id::text = owner_id
  )
$$;
revoke all on function public.can_view_study_avatar(text) from public, anon;
grant execute on function public.can_view_study_avatar(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('study-avatars', 'study-avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']);
create policy study_avatars_read on storage.objects
  for select to authenticated using (
    bucket_id = 'study-avatars' and public.can_view_study_avatar((storage.foldername(name))[1])
  );
create policy study_avatars_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'study-avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy study_avatars_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'study-avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );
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

-- Original document authors can delete the whole document and its job links.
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
