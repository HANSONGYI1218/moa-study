'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Globe2, Link2 } from 'lucide-react';
import SiteIcon from '@/components/site-icon';
import { publicJobPreviewUrl, type JobLinkMetadata } from '@/lib/job-link-preview';
import type { Entry } from '@/lib/model';
import styles from './job-board.module.css';

export default function JobLinkPreview({ job, source }: { job: Entry; source?: string }) {
  const [metadata, setMetadata] = useState<JobLinkMetadata>();
  const publicUrl = source && publicJobPreviewUrl(source);
  const domain = source && new URL(source).hostname.replace(/^www\./, '');

  useEffect(() => {
    if (!publicUrl) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ url: publicUrl });
    void fetch(`/api/job-link-preview?${query}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const preview: JobLinkMetadata = await response.json();
        if (!controller.signal.aborted) setMetadata(preview);
      })
      .catch(() => { /* The saved job title and link remain available. */ });
    return () => controller.abort();
  }, [publicUrl]);

  return <section className={`panel ${styles.previewPane}`} aria-label="원문 미리보기">
    <div className={styles.previewHeading}>
      <h3><Globe2 size={16} aria-hidden="true" />원문 미리보기</h3>
      {source && <a className="button secondary compact" href={source} target="_blank" rel="noreferrer">
        원문 열기<ArrowUpRight size={15} aria-hidden="true" />
      </a>}
    </div>
    {source ? <>
      <a className={styles.previewCard} href={source} target="_blank" rel="noreferrer">
        <span className={styles.previewDomain}>
          <SiteIcon url={source} size={16} />
          <span>{metadata?.siteName && `${metadata.siteName} · `}{domain}</span>
        </span>
        <strong>{metadata?.title || job.title}</strong>
        {metadata?.description && <span className={styles.previewDescription}>{metadata.description}</span>}
      </a>
      {metadata?.canEmbed && publicUrl && <iframe className={styles.previewFrame}
        title={`${job.data.company || job.title} 공고 원문`}
        src={publicUrl} referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin" loading="lazy" />}
    </> : <p className={styles.previewEmpty}><Link2 size={17} aria-hidden="true" />등록된 공고 링크가 없어요.</p>}
  </section>;
}
