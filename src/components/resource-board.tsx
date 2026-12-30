'use client';

import { useState, type DragEvent } from 'react';
import { ArrowRightLeft, Award, Building2, Download, FileText, FolderOpen, Languages, type LucideIcon, MessageCircleQuestion, PenLine, Shapes } from 'lucide-react';
import SiteIcon from '@/components/site-icon';
import { ProfileAvatar } from '@/components/profile-form';
import { type Entry, safeUrl } from '@/lib/model';
import { resourceCategories, resourceCategory } from '@/lib/resource-categories';
import styles from './resource-board.module.css';

type Category = ReturnType<typeof resourceCategory>;

const looks: Record<Category, { Icon: LucideIcon; tone: 'violet' | 'blue' | 'amber' | 'pink' }> = {
  '자소서': { Icon: PenLine, tone: 'violet' },
  '포트폴리오': { Icon: FolderOpen, tone: 'blue' },
  '어학': { Icon: Languages, tone: 'amber' },
  '자격증': { Icon: Award, tone: 'pink' },
  '면접': { Icon: MessageCircleQuestion, tone: 'blue' },
  '기업 분석': { Icon: Building2, tone: 'amber' },
  '기타': { Icon: Shapes, tone: 'violet' },
};

const categoryOf = (entry: Entry) => resourceCategory(entry.kind === 'attachment' ? entry.data.category : entry.data.subject);

/** Shared links and files in one column per category. */
export default function ResourceBoard({ entries, categories, currentUserId, authorOf, onMove, onDownload }: {
  /** Links and library files, oldest first. */
  entries: Entry[];
  categories: readonly Category[];
  currentUserId: string;
  authorOf: (entry: Entry) => { name: string; avatarUrl?: string };
  onMove: (link: Entry, category: Category) => void;
  onDownload: (file: Entry) => void;
}) {
  const [dragged, setDragged] = useState<Entry | null>(null);
  const [over, setOver] = useState<Category | null>(null);

  // Both events must be accepted, or a drop right after entering a column is refused.
  function accept(event: DragEvent, category: Category) {
    if (!dragged) return;
    event.preventDefault();
    setOver(category);
  }

  function move(link: Entry, category: Category) {
    if (categoryOf(link) !== category) onMove(link, category);
  }

  return <div className={styles.board} role="group" aria-label="자료 보드">
    {categories.map(category => {
      const cards = entries.filter(entry => categoryOf(entry) === category).reverse();
      const { Icon, tone } = looks[category];
      return <section key={category} aria-label={category} className={`kanban-col ${styles.column} ${dragged && over === category ? styles.over : ''}`}
        onDragEnter={event => accept(event, category)} onDragOver={event => accept(event, category)}
        onDrop={event => {
          if (!dragged) return;
          event.preventDefault();
          move(dragged, category);
          setDragged(null);
        }}>
        <div className={`kanban-head ${styles.head}`}><span className={`${styles.icon} ${styles[tone]}`}><Icon size={17} aria-hidden="true" /></span><h3>{category}</h3><span className="count">{cards.length}</span></div>
        {cards.map(entry => {
          const author = authorOf(entry);
          const url = safeUrl(entry.data.url ?? '');
          // The database lets only the author change a link, and nobody change a file.
          const movable = entry.kind === 'resource' && entry.created_by === currentUserId;
          const detail = entry.kind === 'attachment' ? `v${entry.data.version} · ${(Number(entry.data.size) / 1024).toFixed(0)} KB` : entry.data.note;
          return <article key={entry.id} className={`${styles.card} ${movable ? styles.movable : ''} ${dragged?.id === entry.id ? styles.dragging : ''}`} draggable={movable}
            onDragStart={event => {
              // Links can be dragged by themselves, so this also runs for cards that cannot move.
              if (!movable) return;
              event.dataTransfer.setDragImage(event.currentTarget, 20, 20);
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', entry.title);
              setDragged(entry);
              setOver(null);
            }}
            onDragEnd={() => setDragged(null)}>
            {entry.kind === 'resource' ? <SiteIcon url={entry.data.url} /> : <span className="site-icon"><FileText size={18} /></span>}
            <div className={styles.text}>
              {entry.kind === 'attachment'
                ? <button type="button" title={entry.title} onClick={() => onDownload(entry)}>{entry.title}</button>
                : url ? <a href={url} title={entry.title} target="_blank" rel="noreferrer">{entry.title}</a>
                : <strong title={entry.title}>{entry.title}</strong>}
              {detail && <p title={detail}>{detail}</p>}
            </div>
            {entry.kind === 'attachment' && <Download size={15} aria-hidden="true" />}
            {movable && <span className={styles.move} title="다른 칸으로 옮기기">
              <ArrowRightLeft size={14} aria-hidden="true" />
              <select aria-label={`${entry.title} 구분`} value={category} onChange={event => move(entry, resourceCategory(event.target.value))}>
                {resourceCategories.map(option => <option key={option}>{option}</option>)}
              </select>
            </span>}
            <span className={styles.author} title={`${author.name} · ${new Date(entry.created_at).toLocaleDateString('ko-KR')}`}><ProfileAvatar name={author.name} src={author.avatarUrl} /></span>
          </article>;
        })}
        {!cards.length && <div className="column-empty">자료가 없어요.</div>}
      </section>;
    })}
  </div>;
}
