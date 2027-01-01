'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Globe2, Link2 } from 'lucide-react';
import { publicJobPreviewUrl } from '@/lib/job-link-preview';
import type { Entry } from '@/lib/model';
import styles from './job-board.module.css';

export default function JobLinkPreview({ job, source, previewSource }: { job: Entry; source?: string; previewSource?: string }) {
  const [allowed, setAllowed] = useState<boolean>();
  const [openDirect, setOpenDirect] = useState(false);
  const address = previewSource ?? source;
  const publicUrl = address && publicJobPreviewUrl(address);
  const externalLink = source ?? previewSource;
  const domain = address && new URL(address).hostname;
  const manualUrl = !publicUrl && address?.startsWith('https://') ? address : undefined;
  const frameUrl = allowed ? publicUrl : openDirect ? manualUrl : undefined;

  useEffect(() => {
    if (!publicUrl) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ url: publicUrl });
    void fetch(`/api/job-link-preview?${query}`, { signal: controller.signal })
      .then(async response => {
        const preview = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setAllowed(preview?.canEmbed === true);
      })
      .catch(() => { if (!controller.signal.aborted) setAllowed(false); });
    return () => controller.abort();
  }, [publicUrl]);

  return <section className={`panel ${styles.previewPane}`} aria-label="웹사이트 미리보기">
    <div className={styles.previewHeading}>
      <div>
        <h3><Globe2 size={16} aria-hidden="true" />웹사이트 미리보기</h3>
        {domain && <small>{domain}</small>}
      </div>
      {externalLink && <a className="button secondary compact" href={externalLink} target="_blank" rel="noreferrer">
        원문 열기<ArrowUpRight size={15} aria-hidden="true" />
      </a>}
    </div>
    {frameUrl ? <iframe className={styles.previewFrame} title={`${job.data.company || job.title} 공고 웹사이트`}
      src={frameUrl} referrerPolicy="no-referrer" sandbox={publicUrl ? 'allow-scripts allow-same-origin' : 'allow-scripts'} />
      : manualUrl ? <div className={styles.previewEmpty}>
        <button type="button" className="button secondary compact" onClick={() => setOpenDirect(true)}>웹페이지 불러오기</button>
      </div> : <p className={styles.previewEmpty} role="status"><Link2 size={17} aria-hidden="true" />
        {publicUrl && allowed === undefined ? '웹페이지 불러오는 중…' : address ? '사이트 설정으로 미리보기가 제한돼요.' : '등록된 공고 링크가 없어요.'}
      </p>}
  </section>;
}
