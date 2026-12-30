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
