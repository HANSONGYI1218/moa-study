'use client';

import { useState, type ReactNode } from 'react';
import { Link2 } from 'lucide-react';
import { safeUrl } from '@/lib/model';

const localSuffixes = new Set(['localhost', 'local', 'internal', 'lan', 'intranet', 'corp', 'home', 'onion', 'invalid', 'test', 'example', 'arpa']);

function faviconUrl(value: string) {
  const href = safeUrl(value);
  if (!href) return undefined;

  const site = new URL(href);
  const hostname = site.hostname.replace(/\.$/, '');
  const suffix = hostname.split('.').at(-1) ?? '';
  if (!hostname.includes('.') || !/^[a-z][a-z0-9-]+$/.test(suffix) || localSuffixes.has(suffix)) return undefined;
  if (site.username || site.password || site.port) return undefined;

  // Only the hostname is needed to look up a favicon.
  const favicon = new URL('https://www.google.com/s2/favicons');
  favicon.searchParams.set('domain', hostname);
  favicon.searchParams.set('sz', '64');
  return favicon.href;
}

export default function SiteIcon({ url, favicon, size = 24, fallback = <Link2 size={19} />, className = '' }: {
  url: string;
  favicon?: string;
  size?: number;
  fallback?: ReactNode;
  className?: string;
}) {
  const src = favicon ?? faviconUrl(url);
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const loaded = !!src && src === loadedSrc;

  return (
    <span className={`site-icon ${className}`} style={{ width: size + 4, height: size + 4 }} aria-hidden="true">
      {!loaded && fallback}
      {src && <img key={src} src={src} alt="" width={size} height={size}
        loading="lazy" decoding="async" referrerPolicy="no-referrer"
        data-loaded={loaded} onLoad={event => {
          // The service returns a 16px generic globe when a 64px lookup has no site icon.
          if (favicon || event.currentTarget.naturalWidth > 16 || event.currentTarget.naturalHeight > 16) setLoadedSrc(src);
        }}
        onError={() => setLoadedSrc(current => current === src ? undefined : current)}
      />}
    </span>
  );
}
