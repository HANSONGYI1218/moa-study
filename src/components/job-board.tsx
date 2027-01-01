'use client';

import { useState, type FormEventHandler, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, BriefcaseBusiness, CalendarDays, Download, FileText, FolderOpen, Link2, Pencil, PenLine, Search, Upload } from 'lucide-react';
import JobCompanyIcon from '@/components/job-company-icon';
import { jobDeadlineCountdown, jobDeadlineDateTime } from '@/lib/job';
import { safeUrl, type Entry } from '@/lib/model';
import styles from './job-board.module.css';

const jobStatuses = [
  { name: '준비 중', tone: styles.preparingBadge },
  { name: '지원 완료', tone: 'blue' },
  { name: '면접 중', tone: 'amber' },
  { name: '완료', tone: 'blue' },
] as const;

const attachmentGroups = [
  { name: '이력서', Icon: FileText },
  { name: '포트폴리오', Icon: FolderOpen },
  { name: '자소서', Icon: PenLine },
] as const;

export const jobAttachmentCategories = attachmentGroups.map(group => group.name);

const jobStatus = (job: Entry) => jobStatuses.find(status => status.name === job.data.status) ?? jobStatuses[0];
const attachmentCategory = (file: Entry) => file.data.category === '자기소개서' ? '자소서' : file.data.category;

function StatusBadge({ job }: { job: Entry }) {
  const { name, tone } = jobStatus(job);
  return <span className={`status-pill ${tone}`}><span aria-hidden="true" />{name}</span>;
}

function Deadline({ job, today }: { job: Entry; today: string }) {
  const { deadline, deadlineTime } = job.data;
  return deadline ? <time dateTime={jobDeadlineDateTime(job)} className={deadline < today ? 'overdue' : undefined}>
    {deadline}{deadlineTime && ` ${deadlineTime}`}
  </time> : <span>상시 채용</span>;
}

export function JobForm({ entry, busy, onSubmit, onCancel }: {
  entry?: Entry;
  busy: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
}) {
  return <form onSubmit={onSubmit} className={styles.addForm}>
    <label className={styles.linkField}>
      <span><Link2 size={16} aria-hidden="true" />공고 링크</span>
      <input name="url" type="url" defaultValue={entry?.data.url} placeholder="https://" disabled={busy} />
    </label>
    <div className={styles.formRow}>
      <label>회사명<input name="company" defaultValue={entry?.data.company} required maxLength={100} placeholder="회사 이름" disabled={busy} /></label>
      <label>회사 홈페이지 (선택)<input name="companySite" type="url" defaultValue={entry?.data.companySite} placeholder="https://" disabled={busy} /></label>
    </div>
    <label>공고 제목<input name="title" defaultValue={entry?.title} required maxLength={200} placeholder="직무 또는 채용 공고 제목" disabled={busy} /></label>
    <div className={styles.formRow}>
      <label>마감일<input name="deadline" type="date" defaultValue={entry?.data.deadline} disabled={busy} /></label>
      <label>마감시간<input name="deadlineTime" type="text" inputMode="numeric" maxLength={5}
        defaultValue={entry?.data.deadlineTime} placeholder="23:59" disabled={busy} /></label>
    </div>
    <label>진행 상태<select name="status" defaultValue={entry ? jobStatus(entry).name : undefined} disabled={busy}>
      {jobStatuses.map(status => <option key={status.name}>{status.name}</option>)}
    </select></label>
    <label>메모<textarea name="note" defaultValue={entry?.data.note} maxLength={5000} disabled={busy} /></label>
    <div className={styles.formActions}>
      <button type="button" className="button secondary" onClick={onCancel} disabled={busy}>취소</button>
      <button className="button" disabled={busy}>{busy ? '저장 중…' : entry ? '저장하기' : '공고 추가'}</button>
    </div>
  </form>;
}

function ApplicationFiles({ files, upload, onDownload }: {
  files: Entry[];
  upload: ReactNode;
  onDownload: (entry: Entry) => void;
}) {
  const [uploadOpen, setUploadOpen] = useState(false);
  const otherFiles = files.filter(file => !attachmentGroups.some(group => group.name === attachmentCategory(file)));
  const groups = attachmentGroups.map(group => ({ ...group, files: files.filter(file => attachmentCategory(file) === group.name) }));
  return <section className={`panel ${styles.filesPane}`} aria-label="지원 서류">
    <div className="panel-head">
      <h3>지원 서류</h3>
      <button type="button" className="button secondary compact" aria-expanded={uploadOpen} onClick={() => setUploadOpen(open => !open)}>
        <Upload size={15} aria-hidden="true" />파일 올리기
      </button>
    </div>
    {uploadOpen && upload}
    <div className={styles.fileGroups}>
      {[...groups, ...(otherFiles.length ? [{ name: '기타', Icon: FileText, files: otherFiles }] : [])].map(({ name, Icon, files: groupFiles }) => <article className={styles.fileGroup} key={name}>
        <h4><Icon size={16} aria-hidden="true" />{name}</h4>
        {groupFiles.length ? <ul className={styles.fileList}>
          {groupFiles.map(file => {
            const size = Number(file.data.size);
            return <li key={file.id}>
              <button type="button" className={styles.file} onClick={() => onDownload(file)}>
                <span><strong>{file.title}</strong><small>v{file.data.version || '1'}{size > 0 ? ` · ${(size / 1024).toFixed(0)} KB` : ''}</small></span>
                <Download size={15} aria-hidden="true" />
              </button>
            </li>;
          })}
        </ul> : <p>첨부 파일 없음</p>}
      </article>)}
    </div>
  </section>;
}

export default function JobBoard({ jobs, selectedId, today, files, onSelect, canEdit, onEdit, onStatusChange, uploadFor, onDownload }: {
  jobs: Entry[];
  selectedId?: string;
  today: string;
  files: Entry[];
  onSelect: (entry: Entry | null) => void;
  canEdit: (entry: Entry) => boolean;
  onEdit: (entry: Entry) => void;
  onStatusChange: (entry: Entry, status: string) => void;
  uploadFor: (entry: Entry) => ReactNode;
  onDownload: (entry: Entry) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('전체');
  const search = query.trim().toLowerCase();
  const visible = jobs.filter(job => (filter === '전체' || jobStatus(job).name === filter)
    && [job.title, ...Object.values(job.data)].join(' ').toLowerCase().includes(search)).reverse();
  const selected = jobs.find(job => job.id === selectedId);
  const active = selected ?? visible[0];
  const source = active ? safeUrl(active.data.url) : undefined;
  const editable = active && canEdit(active);
  const deadline = active?.data.deadline;

  return <div className={`${styles.board}${selected ? ` ${styles.opened}` : ''}`}>
    <section className={`panel ${styles.listPane}`} aria-label="공고 목록">
      <div className="panel-head"><h3>공고 목록</h3><span className="count">{visible.length}</span></div>
      <div className={styles.filters}>
        <div className="search"><Search size={16} aria-hidden="true" />
          <input aria-label="검색" placeholder="회사명이나 공고 검색" value={query} onChange={event => {
            setQuery(event.target.value);
            onSelect(null);
          }} />
        </div>
        <select aria-label="필터" value={filter} onChange={event => {
          setFilter(event.target.value);
          onSelect(null);
        }}>
          <option>전체</option>{jobStatuses.map(status => <option key={status.name}>{status.name}</option>)}
        </select>
      </div>
      {visible.length ? <ul className={styles.jobList}>
        {visible.map(job => <li key={job.id}>
          <button type="button" className={styles.jobRow} aria-pressed={job.id === active?.id} onClick={() => onSelect(job)}>
            <span className={styles.identity}>
              <JobCompanyIcon job={job} />
              <span><small className={styles.company}>{job.data.company || '회사명 미등록'}</small><strong>{job.title}</strong></span>
            </span>
            <span className={styles.rowMeta}><StatusBadge job={job} /><Deadline job={job} today={today} /></span>
          </button>
        </li>)}
      </ul> : <p className={styles.emptyList}>{jobs.length ? '조건에 맞는 공고가 없어요.' : '아직 등록된 공고가 없어요.'}</p>}
    </section>

    <div className={styles.detailPane}>
      {active ? <>
        <section className={`panel ${styles.summary}`} aria-label="공고 상세">
          <button type="button" className={`text-button ${styles.back}`} onClick={() => onSelect(null)}><ArrowLeft size={16} aria-hidden="true" />공고 목록</button>
          <div className={styles.detailTitle}>
            <div className={styles.detailIdentity}>
              <JobCompanyIcon job={active} size={36} />
              <div><p className={styles.company}>{active.data.company || '회사명 미등록'}</p><h2>{active.title}</h2></div>
            </div>
            <div className={styles.detailActions}>
              {editable && <button type="button" className="button secondary" onClick={() => onEdit(active)}>
                <Pencil size={15} aria-hidden="true" />공고 수정
              </button>}
              {source && <a className="button secondary" href={source} target="_blank" rel="noreferrer">공고 원문 <ArrowUpRight size={15} aria-hidden="true" /></a>}
            </div>
          </div>
          <div className={styles.details}>
            <div className={styles.deadlineCard}>
              <div><small><CalendarDays size={15} aria-hidden="true" />마감일</small><Deadline job={active} today={today} /></div>
              {deadline && <strong className={styles.countdown} data-expired={deadline < today}>{jobDeadlineCountdown(deadline, today)}</strong>}
            </div>
            {editable ? <label>진행 상태
              <select className={jobStatus(active).name === '준비 중' ? styles.preparingSelect : undefined}
                value={jobStatus(active).name} onChange={event => onStatusChange(active, event.target.value)}>
                {jobStatuses.map(status => <option key={status.name}>{status.name}</option>)}
              </select>
            </label> : <div><small>진행 상태</small><StatusBadge job={active} /></div>}
          </div>
          {active.data.note && <div className={styles.note}><h3>메모</h3><p>{active.data.note}</p></div>}
        </section>
        <ApplicationFiles key={active.id} files={files.filter(file => file.data.parent === active.id).reverse()}
          upload={uploadFor(active)} onDownload={onDownload} />
      </> : <section className={`panel ${styles.emptyDetail}`} aria-label="공고 상세">
        <span className="tile-icon violet"><BriefcaseBusiness size={20} aria-hidden="true" /></span>
        <div><h3>공고 상세</h3><p>{jobs.length ? '검색 조건을 바꿔 공고를 찾아보세요.' : '공고를 추가하면 상세와 지원 서류를 이곳에서 볼 수 있어요.'}</p></div>
      </section>}
    </div>
  </div>;
}
