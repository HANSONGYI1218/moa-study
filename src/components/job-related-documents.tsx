'use client';

import { useState, type ReactNode } from 'react';
import { CircleMinus, Files, FileText, Plus, Search } from 'lucide-react';
import { relatedDocumentIds } from '@/lib/job';
import { documentRootId, type Entry } from '@/lib/model';
import { resourceCategory } from '@/lib/resource-categories';
import styles from './job-board.module.css';

export default function JobRelatedDocuments({ job, documents, canEdit, busy, renderContributors, onOpen, onChange }: {
  job: Entry;
  documents: Entry[];
  canEdit: boolean;
  busy: boolean;
  renderContributors: (document: Entry) => ReactNode;
  onOpen: (document: Entry) => void;
  onChange: (rootId: string, linked: boolean) => Promise<boolean>;
}) {
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const documentByRoot = new Map(documents.map(document => [documentRootId(document), document]));
  const linkedIds = new Set(relatedDocumentIds(job));
  const linked = Array.from(linkedIds, id => documentByRoot.get(id)).filter(document => document !== undefined);
  const candidates = documents.filter(document => !linkedIds.has(documentRootId(document))).reverse();
  const search = query.trim().toLowerCase();
  const matches = candidates.filter(document =>
    `${document.title} ${resourceCategory(document.data.subject)}`.toLowerCase().includes(search),
  );

  function togglePicker() {
    setQuery('');
    setPicking(open => !open);
  }

  return <section className={`panel ${styles.relatedPane}`} aria-label="관련 문서">
    <div className="panel-head">
      <h3><Files size={17} aria-hidden="true" />관련 문서</h3>
      {canEdit && <button type="button" className="button secondary compact" aria-expanded={picking} disabled={busy} onClick={togglePicker}>
        <Plus size={15} aria-hidden="true" />문서 연결
      </button>}
    </div>

    {canEdit && picking && <div className={styles.documentPicker} role="group" aria-label="연결할 문서 선택">
      {candidates.length > 0 && <div className="search">
        <Search size={15} aria-hidden="true" />
        <input aria-label="연결할 문서 검색" placeholder="문서 제목이나 구분 검색" value={query} onChange={event => setQuery(event.target.value)} />
      </div>}
      {matches.length ? <ul className={styles.relatedList}>
        {matches.map(document => <li key={documentRootId(document)}>
          <button type="button" className={styles.relatedDocument} disabled={busy}
            onClick={async () => { if (await onChange(documentRootId(document), true)) togglePicker(); }}>
            <span className={styles.relatedDocumentInfo}><strong>{document.title}</strong><small>{resourceCategory(document.data.subject)}</small></span>
            <Plus size={16} aria-hidden="true" />
            <span className="sr-only">연결</span>
          </button>
        </li>)}
      </ul> : <p className={styles.relatedEmpty}>{candidates.length ? '검색에 맞는 문서가 없어요.'
        : documents.length ? '연결할 문서를 모두 연결했어요.' : '문서 탭에서 만든 문서를 여기서 연결할 수 있어요.'}</p>}
    </div>}

    {linked.length ? <ul className={styles.relatedList}>
      {linked.map(document => <li key={documentRootId(document)}>
        <button type="button" className={styles.relatedDocument} onClick={() => onOpen(document)}>
          <FileText size={17} className={styles.relatedIcon} aria-hidden="true" />
          <span className={styles.relatedDocumentInfo}><strong>{document.title}</strong><small>{resourceCategory(document.data.subject)} · v{document.data.version || '1'}</small></span>
          {renderContributors(document)}
        </button>
        {canEdit && <button type="button" className={`icon-button ${styles.unlinkDocument}`} title="연결 해제"
          aria-label={`${document.title} 연결 해제`} disabled={busy} onClick={() => void onChange(documentRootId(document), false)}>
          <CircleMinus size={15} aria-hidden="true" />
        </button>}
      </li>)}
    </ul> : !picking && <p className={styles.relatedEmpty}>연결된 문서가 없어요.</p>}
  </section>;
}
