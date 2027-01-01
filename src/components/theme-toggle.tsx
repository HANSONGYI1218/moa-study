'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const storageKey = 'moa-theme';
type Theme = 'light' | 'dark';

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      let saved: string | null = null;
      try { saved = localStorage.getItem(storageKey); } catch { /* Storage may be unavailable. */ }
      const next = saved === 'dark' || (saved !== 'light' && media.matches) ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    sync();
    media.addEventListener('change', sync);
    window.addEventListener('storage', sync);
    return () => {
      media.removeEventListener('change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function selectTheme(next: Theme) {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try { localStorage.setItem(storageKey, next); } catch { /* Keep the current-session selection. */ }
  }

  return <div className="theme-switcher" role="group" aria-label="화면 모드">
    <button type="button" aria-pressed={theme === 'light'} onClick={() => selectTheme('light')}>
      <Sun size={13} aria-hidden="true" />화이트 모드
    </button>
    <button type="button" aria-pressed={theme === 'dark'} onClick={() => selectTheme('dark')}>
      <Moon size={13} aria-hidden="true" />다크 모드
    </button>
  </div>;
}
