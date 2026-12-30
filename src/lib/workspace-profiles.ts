'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

type ProfileRow = { user_id: string; display_name: string; avatar_path: string | null };
type MemberProfile = { display_name: string; avatar_url?: string };

export function displayName(user: User | null) {
  const name = user?.user_metadata.display_name;
  return (typeof name === 'string' && name.trim().slice(0, 40)) || user?.email?.split('@')[0] || '스터디 메이트';
}

export function useWorkspaceProfiles(workspaceId: string | undefined, page: string) {
  const profileRequest = useRef(0);
  const [sharedProfiles, setSharedProfiles] = useState<{ id: string; byUser: Map<string, MemberProfile> }>();
  const profiles = sharedProfiles?.id === workspaceId ? sharedProfiles?.byUser : undefined;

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

  return { profiles, refreshProfiles };
}
