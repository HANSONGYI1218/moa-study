'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const storageKey = 'moa-theme';

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      let saved: string | null = null;
      try { saved = localStorage.getItem(storageKey); } catch { /* Storage may be unavailable. */ }
      const next = saved === 'dark' || (saved !== 'light' && media.matches);
      document.documentElement.dataset.theme = next ? 'dark' : 'light';
      setDark(next);
    };
    sync();
    media.addEventListener('change', sync);
    window.addEventListener('storage', sync);
    return () => {
      media.removeEventListener('change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function toggle() {
    const next = !dark;
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    setDark(next);
    try { localStorage.setItem(storageKey, next ? 'dark' : 'light'); } catch { /* Keep the current-session selection. */ }
  }

  return <button className="theme-toggle" type="button" onClick={toggle}
    aria-label={dark ? '라이트 모드로 전환' : '다크 모드로 전환'} aria-pressed={dark}
    title={dark ? '라이트 모드로 전환' : '다크 모드로 전환'}>
    {dark ? <Sun size={18} /> : <Moon size={18} />}
    <span>{dark ? '라이트 모드' : '다크 모드'}</span>
  </button>;
}
