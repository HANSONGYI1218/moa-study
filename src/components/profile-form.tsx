'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { Camera, UserRound } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { displayName } from '@/lib/workspace-profiles';

const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function ProfileAvatar({ name, src }: { name: string; src?: string }) {
  const [failed, setFailed] = useState<string>();
  return <span className="avatar" aria-hidden="true" title={name}>
    {src && failed !== src ? <img src={src} alt="" decoding="async" onError={() => setFailed(src)} /> : <UserRound aria-hidden="true" />}
  </span>;
}

export default function ProfileForm({ user, avatarUrl, saving, disabled, onSavingChange, onSaved }: {
  user: User;
  avatarUrl?: string;
  saving: boolean;
  disabled: boolean;
  onSavingChange: (saving: boolean) => void;
  onSaved: (user: User) => void;
}) {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState('');
  const name = displayName(user);
  const currentPath: string | undefined =
    typeof user.user_metadata.avatar_path === 'string' && user.user_metadata.avatar_path.startsWith(user.id + '/')
      ? user.user_metadata.avatar_path : undefined;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choosePhoto(next?: File) {
    if (!next) return;
    if (!Object.hasOwn(extensions, next.type) || next.size > 2 * 1024 * 1024) {
      setError('JPG, PNG, WebP 사진을 2MB 이하로 선택해 주세요.');
      return;
    }
    setError('');
    setRemovePhoto(false);
    setFile(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || disabled) return;
    const form = new FormData(event.currentTarget);
    const newName = String(form.get('displayName') ?? '').trim();
    if (!newName || newName.length > 40) {
      setError('이름을 1~40자로 입력해 주세요.');
      return;
    }
    onSavingChange(true);
    setError('');
    const storage = supabase.storage.from('study-avatars');
    let uploaded: string | undefined;
    try {
      if (file) {
        const path = `${user.id}/${crypto.randomUUID()}.${extensions[file.type]}`;
        const { error } = await storage.upload(path, file);
        if (error) throw new Error('사진을 업로드하지 못했어요.');
        uploaded = path;
      }
      const path = uploaded ?? (removePhoto ? null : currentPath);
      const { data, error } = await supabase.auth.updateUser({ data: { display_name: newName, avatar_path: path ?? null } });
      if (error || !data.user) throw new Error('프로필을 저장하지 못했어요.');
      if (currentPath && currentPath !== path) void storage.remove([currentPath]);
      onSaved(data.user);
    } catch (failure) {
      if (uploaded) void storage.remove([uploaded]);
      setError(failure instanceof Error ? failure.message : '프로필을 저장하지 못했어요.');
    } finally {
      onSavingChange(false);
    }
  }

  return <form onSubmit={save} className="profile-form">
    <div className="profile-photo">
      <ProfileAvatar name={name} src={file ? preview : removePhoto ? undefined : avatarUrl} />
      <div>
        <label className="photo-input">
          <span><Camera size={16} />사진 선택</span>
          <input type="file" aria-label="프로필 사진" accept="image/jpeg,image/png,image/webp"
            onChange={event => { choosePhoto(event.target.files?.[0]); event.target.value = ''; }} disabled={disabled} />
        </label>
        {(file || (currentPath && !removePhoto)) && <button type="button" className="text-button"
          onClick={() => { setFile(undefined); setPreview(undefined); setRemovePhoto(true); }} disabled={disabled}>
          사진 제거
        </button>}
        <small>JPG, PNG, WebP · 최대 2MB</small>
      </div>
    </div>
    <label>표시 이름<input name="displayName" defaultValue={name} maxLength={40} autoComplete="nickname" required disabled={disabled} /></label>
    {error && <p className="notice-inline" role="alert">{error}</p>}
    <button className="button full" disabled={disabled}>{saving ? '저장 중…' : '프로필 저장'}</button>
  </form>;
}
