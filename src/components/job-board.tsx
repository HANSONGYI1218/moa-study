'use client';

import { useState, type DragEvent, type FormEventHandler, type ReactElement, type ReactNode } from 'react';
import { ContextMenu } from '@base-ui/react/context-menu';
import { Tabs } from '@base-ui/react/tabs';
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpRight, BriefcaseBusiness, Check, Download, FileText, FolderOpen, Link2, Pencil, PenLine, Search, Upload } from 'lucide-react';
import JobCompanyIcon from '@/components/job-company-icon';
import JobRelatedDocuments from '@/components/job-related-documents';
import type { Member } from '@/components/member-stack';
import { jobDeadlineCountdown, jobDeadlineDateTime, jobRecruitmentStages } from '@/lib/job';
import { attachmentAccept, daysUntil, safeUrl, type Entry } from '@/lib/model';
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

type JobAttachmentCategory = (typeof attachmentGroups)[number]['name'];

const jobStatus = (job: Entry) => jobStatuses.find(status => status.name === job.data.status) ?? jobStatuses[0];
const attachmentCategory = (file: Entry) => file.data.category === '자기소개서' ? '자소서' : file.data.category;

function fitListPadding(pane: HTMLElement | null) {
  if (!pane) return;

  const updatePadding = () => {
    const styles = getComputedStyle(pane);
    const borders = parseFloat(styles.borderLeftWidth) + parseFloat(styles.borderRightWidth);
    const gutter = Math.max(0, (pane.offsetWidth - pane.clientWidth - borders) / 2);
    pane.style.setProperty('--list-scrollbar-gutter', `${gutter}px`);
  };

  updatePadding();
  const observer = new ResizeObserver(updatePadding);
  observer.observe(pane);
  return () => observer.disconnect();
}

function readJobOrder(key: string) {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(saved)) return saved.filter((id): id is string => typeof id === 'string');
  } catch { /* Use the default order when browser storage is unavailable. */ }
  return [];
}

function JobOrderMenu({ trigger, onMoveUp, onMoveDown }: { trigger: ReactElement; onMoveUp?: () => void; onMoveDown?: () => void }) {
  if (!onMoveUp && !onMoveDown) return trigger;

  return <ContextMenu.Root>
    <ContextMenu.Trigger render={trigger}
      aria-keyshortcuts={[onMoveUp && 'Alt+ArrowUp', onMoveDown && 'Alt+ArrowDown'].filter(Boolean).join(' ')}
      onKeyDown={event => {
        if (!event.altKey) return;
        const move = event.key === 'ArrowUp' ? onMoveUp : event.key === 'ArrowDown' ? onMoveDown : undefined;
        if (move) { event.preventDefault(); move(); }
      }} />
    <ContextMenu.Portal>
      <ContextMenu.Positioner className="action-menu-positioner">
        <ContextMenu.Popup className="action-menu" aria-label="공고 순서 변경">
          <ContextMenu.Item className="action-menu-item" onClick={onMoveUp} disabled={!onMoveUp}>
            <ArrowUp size={16} aria-hidden="true" />위로 이동
          </ContextMenu.Item>
          <ContextMenu.Item className="action-menu-item" onClick={onMoveDown} disabled={!onMoveDown}>
            <ArrowDown size={16} aria-hidden="true" />아래로 이동
          </ContextMenu.Item>
        </ContextMenu.Popup>
      </ContextMenu.Positioner>
    </ContextMenu.Portal>
  </ContextMenu.Root>;
}

function StatusBadge({ job }: { job: Entry }) {
  const { name, tone } = jobStatus(job);
  return <span className={`status-pill ${tone}`}><span aria-hidden="true" />{name}</span>;
}

function JobProgress({ job, busy, onChange }: { job: Entry; busy: boolean; onChange?: (stage: string) => void }) {
  const stages = jobRecruitmentStages(job.data.recruitmentStages);
  const selected = job.data.recruitmentStage;
  const index = Number(selected);
  const hasSavedStage = Number.isInteger(index) && index >= 0 && index < stages.length;
  const current = selected === 'none' ? -1 : (hasSavedStage ? index : 0);
  return <section className={styles.detailSection} aria-label="지원 진행">
    <div className={styles.progressHeader}>
      <h3>지원 단계</h3>
      {onChange && stages.length > 0 && <select aria-label="현재 단계" value={current < 0 ? 'none' : String(current)}
        disabled={busy} onChange={event => onChange(event.target.value)}>
        <option value="none">현재 단계 미지정</option>
        {stages.map((stage, index) => <option value={index} key={index}>{stage}</option>)}
      </select>}
    </div>
    {stages.length ? <ol className={styles.progress} role="list" aria-label="회사 채용 단계">
      {stages.map((name, index) => <li key={index} aria-current={index === current ? 'step' : undefined} data-passed={index < current}>
        <span className={styles.stepMarker} aria-hidden="true">
          {index < current ? <Check size={14} strokeWidth={2.5} /> : index + 1}
        </span>
        <span>{name}</span>
      </li>)}
    </ol> : <p className={styles.progressEmpty}>등록된 채용 단계가 없어요.</p>}
  </section>;
}

function Deadline({ job, today, showTimePlaceholder = false }: { job: Entry; today: string; showTimePlaceholder?: boolean }) {
  const { deadline, deadlineTime } = job.data;
  if (!deadline) return <span>상시 채용</span>;

  const time = deadlineTime || (showTimePlaceholder ? '시간 미정' : '');
  return <time dateTime={jobDeadlineDateTime(job)} className={deadline < today ? 'overdue' : undefined}>
    {deadline}{time && ` ${time}`}
  </time>;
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
    <label>채용 단계<textarea name="recruitmentStages" defaultValue={entry?.data.recruitmentStages}
      placeholder="공고에 나온 순서대로 한 줄에 한 단계씩 입력" maxLength={2000} disabled={busy} /></label>
    <label>채용 단계 출처<input name="recruitmentSource" type="url" defaultValue={entry?.data.recruitmentSource}
      placeholder="https://" disabled={busy} /></label>
    <label>메모<textarea name="note" defaultValue={entry?.data.note} maxLength={5000} disabled={busy} /></label>
    <div className={styles.formActions}>
      <button type="button" className="button secondary" onClick={onCancel} disabled={busy}>취소</button>
      <button className="button" disabled={busy}>{busy ? '저장 중…' : entry ? '저장하기' : '공고 추가'}</button>
    </div>
  </form>;
}

function ApplicationFiles({ files, uploadDisabled, demo, onUpload, onDownload }: {
  files: Entry[];
  uploadDisabled: boolean;
  demo: boolean;
  onUpload: (category: JobAttachmentCategory, file: File) => void;
  onDownload: (entry: Entry) => void;
}) {
  const otherFiles = files.filter(file => !attachmentGroups.some(group => group.name === attachmentCategory(file)));
  const groups = attachmentGroups.map(group => ({ ...group, files: files.filter(file => attachmentCategory(file) === group.name) }));
  return <section className={styles.detailSection} aria-label="지원 서류">
    <div className="panel-head"><h3>지원 서류</h3><small>{demo ? '공유 모드에서 업로드할 수 있어요.' : '파일당 최대 10MB'}</small></div>
    <div className={styles.fileGroups}>
      {[...groups, ...(otherFiles.length ? [{ name: '기타' as const, Icon: FileText, files: otherFiles }] : [])].map(({ name, Icon, files: groupFiles }) => <article className={styles.fileGroup} key={name}>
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
        </ul> : null}
        {name !== '기타' && <label className={`button compact ${styles.fileAdd}`} data-disabled={uploadDisabled}>
          <Upload size={15} aria-hidden="true" />파일 추가
          <input className="sr-only" type="file" aria-label={`${name} 파일 추가`} accept={attachmentAccept} disabled={uploadDisabled}
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) onUpload(name, file);
            }} />
        </label>}
      </article>)}
    </div>
  </section>;
}

export default function JobBoard({ jobs, members, currentUserId, selectedId, authorId, today, files, documents, renderDocumentContributors, orderKey, demo, busy,
  onSelect, onSelectAuthor, canEdit, onEdit, onStageChange, onUpload, onDownload, onOpenDocument, onChangeDocumentLink }: {
  jobs: Entry[];
  members: Member[];
  currentUserId: string;
  selectedId?: string;
  authorId?: string;
  today: string;
  files: Entry[];
  documents: Entry[];
  renderDocumentContributors: (document: Entry) => ReactNode;
  orderKey: string;
  demo: boolean;
  busy: boolean;
  onSelect: (entry: Entry | null) => void;
  onSelectAuthor: (authorId: string) => void;
  canEdit: (entry: Entry) => boolean;
  onEdit: (entry: Entry) => void;
  onStageChange: (entry: Entry, stage: string) => void;
  onUpload: (entry: Entry, category: JobAttachmentCategory, file: File) => void;
  onDownload: (entry: Entry) => void;
  onOpenDocument: (document: Entry) => void;
  onChangeDocumentLink: (job: Entry, rootId: string, linked: boolean) => Promise<boolean>;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('전체');
  const [order, setOrder] = useState(() => readJobOrder(orderKey));
  const [draggedId, setDraggedId] = useState<string>();
  const [dropTarget, setDropTarget] = useState<{ id: string; after: boolean }>();
  const [moveAnnouncement, setMoveAnnouncement] = useState('');
  const authors = new Map(members.map(member => [member.id, member.name]));
  const selected = jobs.find(job => job.id === selectedId);
  for (const job of jobs) {
    if (!authors.has(job.created_by)) authors.set(job.created_by, job.data.author?.trim() || '스터디 멤버');
  }
  const activeAuthorId = selected?.created_by ?? (authorId && authors.has(authorId) ? authorId : currentUserId);
  const search = query.trim().toLowerCase();
  const positions = new Map(order.map((id, index) => [id, index]));
  const ordered = [...jobs].reverse().sort((a, b) => (positions.get(a.id) ?? -1) - (positions.get(b.id) ?? -1));
  const authorJobs = ordered.filter(job => job.created_by === activeAuthorId);
  const visible = authorJobs.filter(job => (filter === '전체' || jobStatus(job).name === filter)
    && [job.title, ...Object.values(job.data)].join(' ').toLowerCase().includes(search));
  const active = selected ?? visible[0];
  const source = active ? safeUrl(active.data.url) : undefined;
  const editable = active && canEdit(active);
  const deadline = active?.data.deadline;
  const remainingDays = deadline ? daysUntil(deadline, today) : -1;

  function moveJob(id: string, targetId: string, after: boolean) {
    const visibleIds = visible.map(job => job.id);
    const job = visible.find(entry => entry.id === id);
    if (!job || id === targetId) return;
    const reordered = visibleIds.filter(visibleId => visibleId !== id);
    const target = reordered.indexOf(targetId);
    if (target < 0) return;
    const position = target + Number(after);
    reordered.splice(position, 0, id);
    if (visibleIds.every((visibleId, index) => reordered[index] === visibleId)) return;

    // Reorder the matching cards in place when a search or status filter is active.
    const visibleSet = new Set(visibleIds);
    let index = 0;
    const next = ordered.map(entry => visibleSet.has(entry.id) ? reordered[index++] : entry.id);
    setOrder(next);
    setMoveAnnouncement(`${job.title}, ${position + 1}번째로 이동했어요.`);
    try { localStorage.setItem(orderKey, JSON.stringify(next)); } catch { /* Keep the current view usable without storage. */ }
  }

  function endDrag() {
    setDraggedId(undefined);
    setDropTarget(undefined);
  }

  function findDropTarget(event: DragEvent<HTMLLIElement>, id: string) {
    const card = event.currentTarget.getBoundingClientRect();
    return { id, after: event.clientY >= card.top + card.height / 2 };
  }

  function allowDrop(event: DragEvent<HTMLLIElement>, id: string) {
    if (!draggedId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const target = draggedId !== id ? findDropTarget(event, id) : undefined;
    setDropTarget(current => current?.id === target?.id && current?.after === target?.after ? current : target);
  }

  const board = <Tabs.Panel value={activeAuthorId} className={`${styles.board}${selected ? ` ${styles.opened}` : ''}`}>
    <section className={`panel ${styles.listPane}`} aria-label="공고 목록" ref={fitListPadding}>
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
        {visible.map((job, index) => <li key={job.id} className={styles.jobCard} draggable={visible.length > 1}
          data-dragging={draggedId === job.id}
          data-drop={dropTarget?.id === job.id ? dropTarget.after ? 'after' : 'before' : undefined}
          onDragStart={event => {
            if (visible.length < 2) return;
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', job.title);
            setDraggedId(job.id);
          }}
          onDragEnd={endDrag}
          onDragEnter={event => allowDrop(event, job.id)}
          onDragOver={event => allowDrop(event, job.id)}
          onDrop={event => {
            if (!draggedId) return;
            event.preventDefault();
            moveJob(draggedId, job.id, findDropTarget(event, job.id).after);
            endDrag();
          }}>
          <JobOrderMenu trigger={<button type="button" className={styles.jobRow} aria-pressed={job.id === active?.id} onClick={() => onSelect(job)}>
              <span className={styles.identity}>
                <JobCompanyIcon job={job} />
                <span>
                  <small className={styles.company}>{job.data.company || '회사명 미등록'}</small>
                  <strong title={job.title}>{job.title}</strong>
                </span>
              </span>
              <span className={styles.rowMeta}><StatusBadge job={job} /><Deadline job={job} today={today} showTimePlaceholder /></span>
            </button>}
            onMoveUp={index > 0 ? () => moveJob(job.id, visible[index - 1].id, false) : undefined}
            onMoveDown={index < visible.length - 1 ? () => moveJob(job.id, visible[index + 1].id, true) : undefined} />
        </li>)}
      </ul> : <p className={styles.emptyList}>{authorJobs.length ? '조건에 맞는 공고가 없어요.' : '아직 등록된 공고가 없어요.'}</p>}
      <span className="sr-only" role="status">{moveAnnouncement}</span>
    </section>

    <div className={styles.detailPane}>
      {active ? <div className={styles.workbench}>
        <section className={`panel ${styles.jobSidebar}`} aria-label="공고 상세">
          <button type="button" className={`text-button ${styles.back}`} onClick={() => onSelect(null)}>
            <ArrowLeft size={16} aria-hidden="true" />공고 목록
          </button>
          <div className={styles.detailHeader}>
            <div className={styles.detailHeading}>
              <div className={styles.detailCompany}>
                <JobCompanyIcon job={active} />
                <p className={styles.company}>{active.data.company || '회사명 미등록'}</p>
              </div>
              <h2 title={active.title}>{active.title}</h2>
            </div>
            <div className={styles.detailActions}>
              {editable && <button type="button" className={`button secondary ${styles.editJob}`} onClick={() => onEdit(active)}>
                <Pencil size={12} aria-hidden="true" />공고 수정
              </button>}
              <div className={styles.deadlineCard} role="group" aria-label="채용 마감">
                <Deadline job={active} today={today} />
                {deadline && <strong className={styles.countdown} data-expired={deadline < today}
                  data-soon={remainingDays >= 0 && remainingDays <= 10}>{jobDeadlineCountdown(deadline, today)}</strong>}
              </div>
            </div>
          </div>
          {active.data.note && <p className={styles.jobMemo}>{active.data.note}</p>}
          <JobProgress job={active} busy={busy} onChange={editable ? stage => onStageChange(active, stage) : undefined} />
          <ApplicationFiles key={active.id} files={files.filter(file => file.data.parent === active.id).reverse()}
            demo={demo} uploadDisabled={demo || busy} onUpload={(category, file) => onUpload(active, category, file)} onDownload={onDownload} />
        </section>
        <div className={styles.relatedColumn}>
          {source && <a className={`panel text-button ${styles.sourceLink}`} href={source} target="_blank" rel="noreferrer">
            원문 열기<ArrowUpRight size={14} aria-hidden="true" />
          </a>}
          <JobRelatedDocuments key={active.id} job={active} documents={documents} canEdit={!!editable}
            busy={busy} renderContributors={renderDocumentContributors}
            onOpen={onOpenDocument} onChange={(rootId, linked) => onChangeDocumentLink(active, rootId, linked)} />
        </div>
      </div> : <section className={`panel ${styles.emptyDetail}`} aria-label="공고 상세">
        <span className="tile-icon violet"><BriefcaseBusiness size={20} aria-hidden="true" /></span>
        <div><h3>공고 상세</h3><p>{authorJobs.length ? '검색 조건을 바꿔 공고를 찾아보세요.' : '공고가 등록되면 상세와 지원 서류를 이곳에서 볼 수 있어요.'}</p></div>
      </section>}
    </div>
  </Tabs.Panel>;

  return <Tabs.Root className={styles.jobBoard} value={activeAuthorId} onValueChange={id => {
    if (typeof id !== 'string' || id === activeAuthorId) return;
    setQuery('');
    setFilter('전체');
    setMoveAnnouncement('');
    endDrag();
    onSelectAuthor(id);
  }}>
    <Tabs.List className={styles.authorTabs} aria-label="공고 작성자" activateOnFocus>
      {[...authors].map(([id, name]) => <Tabs.Tab key={id} className={styles.authorTab} value={id}>
        {id === currentUserId ? '내 공고' : `${name} 공고`}
      </Tabs.Tab>)}
    </Tabs.List>
    {board}
  </Tabs.Root>;
}
