'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export const linkCategories = ['공통', 'AWS SAA', 'CKA', '영어', '취업'];
export const fileCategories = ['자료', '실습', '기타'];
const demoCategoriesKey = 'moa-demo-resource-categories';

type ProfileRow = { user_id: string; display_name: string; avatar_path: string | null };
type MemberProfile = { display_name: string; avatar_url?: string };

export function displayName(user: User | null) {
  const name = user?.user_metadata.display_name;
  return (typeof name === 'string' && name.trim().slice(0, 40)) || user?.email?.split('@')[0] || '스터디 메이트';
}

export function useWorkspaceCatalog(workspaceId: string | undefined, page: string) {
  const profileRequest = useRef(0);
  const [demoCategories, setDemoCategories] = useState<string[]>([]);
  const [sharedCategories, setSharedCategories] = useState<{ id: string; names: string[] }>();
  const [sharedProfiles, setSharedProfiles] = useState<{ id: string; byUser: Map<string, MemberProfile> }>();
  const customCategories = supabase ? (sharedCategories?.id === workspaceId ? sharedCategories?.names ?? [] : []) : demoCategories;
  const profiles = sharedProfiles?.id === workspaceId ? sharedProfiles?.byUser : undefined;

  useEffect(() => {
    if (supabase) return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(demoCategoriesKey) ?? '[]');
      if (Array.isArray(saved)) setDemoCategories(saved.filter(value => typeof value === 'string'));
    } catch { /* The demo still works without storage. */ }
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !workspaceId) return;
    let active = true;
    const refresh = async () => {
      const { data, error } = await client.from('resource_categories').select('name')
        .eq('workspace_id', workspaceId).order('name');
      if (active && !error) setSharedCategories({ id: workspaceId, names: (data ?? []).map(row => row.name) });
    };
    void refresh();
    const channel = client.channel('resource-categories-' + workspaceId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'resource_categories', filter: `workspace_id=eq.${workspaceId}` }, () => void refresh())
      .subscribe(status => { if (status === 'SUBSCRIBED') void refresh(); });
    return () => { active = false; void client.removeChannel(channel); };
  }, [workspaceId]);

  const refreshProfiles = useCallback(async () => {
    const request = ++profileRequest.current;
    if (!supabase || !workspaceId) return;
    const { data, error } = await supabase.rpc('study_member_profiles', { wid: workspaceId });
    if (error) return;

    const rows = (data ?? []) as ProfileRow[];
    const paths = rows.flatMap(row => row.avatar_path ? [row.avatar_path] : []);
    const avatarUrls = new Map<string, string>();
    if (paths.length) {
      const { data: avatars } = await supabase.storage.from('study-avatars').createSignedUrls(paths, 3600);
      for (const avatar of avatars ?? []) {
        if (avatar.path && avatar.signedUrl && !avatar.error) avatarUrls.set(avatar.path, avatar.signedUrl);
      }
    }
    const byUser = new Map(rows.map(row => [row.user_id, {
      display_name: row.display_name,
      avatar_url: row.avatar_path ? avatarUrls.get(row.avatar_path) : undefined,
    }]));
    if (request === profileRequest.current) setSharedProfiles({ id: workspaceId, byUser });
  }, [workspaceId]);

  useEffect(() => {
    void refreshProfiles();
    window.addEventListener('focus', refreshProfiles);
    const timer = window.setInterval(refreshProfiles, 30 * 60 * 1000);
    return () => {
      window.removeEventListener('focus', refreshProfiles);
      window.clearInterval(timer);
    };
  }, [page, refreshProfiles]);

  async function addCategory(name: string) {
    const existing = customCategories.find(option => option.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    if (!supabase) {
      const names = [...demoCategories, name];
      setDemoCategories(names);
      try { localStorage.setItem(demoCategoriesKey, JSON.stringify(names)); } catch { /* Keep this session usable. */ }
      return name;
    }
    if (!workspaceId) throw new Error('스터디를 선택해 주세요.');
    const { error } = await supabase.from('resource_categories').insert({ workspace_id: workspaceId, name });
    if (error?.code === '23505') {
      const { data } = await supabase.from('resource_categories').select('name').eq('workspace_id', workspaceId).order('name');
      const names = (data ?? []).map(row => row.name as string);
      const matchingName = names.find(option => option.toLowerCase() === name.toLowerCase());
      if (matchingName) {
        setSharedCategories({ id: workspaceId, names });
        return matchingName;
      }
    }
    if (error) throw new Error('구분을 저장하지 못했어요. 다시 시도해 주세요.');
    setSharedCategories(current => ({
      id: workspaceId,
      names: [...new Set([...(current?.id === workspaceId ? current.names : []), name])].sort((a, b) => a.localeCompare(b, 'ko')),
    }));
    return name;
  }

  return { customCategories, profiles, refreshProfiles, addCategory };
}
