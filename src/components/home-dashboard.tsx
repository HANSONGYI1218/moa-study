import type { ReactNode } from 'react';
import { ArrowRight, BriefcaseBusiness, CalendarDays, Check, ClipboardList, History, Plus } from 'lucide-react';
import JobCompanyIcon from '@/components/job-company-icon';
import { ProfileAvatar } from '@/components/profile-form';
import ScrumBody from '@/components/scrum-fields';
import { type Entry, type Kind, daysUntil } from '@/lib/model';
import { jobDeadlineCountdown, jobDeadlineDateTime } from '@/lib/job';
import { resourceCategory } from '@/lib/resource-categories';
import { scheduleCategory, scheduleDates, scheduleTone } from '@/lib/schedule';
import styles from './home-dashboard.module.css';

type Profile = { display_name: string; avatar_url?: string };
type Props = {
  today: string;
  me: { id: string; name: string };
  /** Undefined until loaded, and always in the demo. */
  profiles?: Map<string, Profile>;
  tasks: Entry[];
  scrums: Entry[];
  /** Calendar events and job deadlines from today on, soonest first. */
  upcoming: Entry[];
  recent: Entry[];
  kindLabels: Record<string, string>;
  onAdd: (kind: Kind) => void;
  onOpen: (entry: Entry) => void;
  onOpenCalendar: () => void;
  onOpenJobs: () => void;
  onOpenPlan: (view: 'board' | 'scrum') => void;
  onToggleTask: (task: Entry) => void;
  onSaveScrum: (entry: Entry, data: Entry['data']) => Promise<void>;
};

const quickAdd: [Kind, string][] = [['task', '할 일'], ['scrum', '스크럼'], ['job', '공고'], ['event', '일정'], ['resource', '자료'], ['document', '문서']];
const upcomingLimit = 4;
const isDone = (task: Entry) => task.data.status === '완료';

export default function HomeDashboard(props: Props) {
  const { today, me, profiles, tasks, scrums, recent, onAdd, onOpen, onOpenPlan } = props;

  const scheduledEvents = props.upcoming.filter(entry => entry.kind === 'event').slice(0, upcomingLimit);
  const jobDeadlines = props.upcoming.filter(entry => entry.kind === 'job' && !['지원 완료', '면접 중', '완료'].includes(entry.data.status))
    .slice(0, upcomingLimit);

  const myTasks = tasks.filter(t => t.created_by === me.id && t.data.date);
  const overdue = myTasks.filter(t => t.data.date < today && !isDone(t)).sort((a, b) => a.data.date.localeCompare(b.data.date));
  const mine = [...overdue, ...myTasks.filter(t => t.data.date === today)];
  const left = mine.filter(t => !isDone(t)).length;

  // Without profiles, fall back to whoever has written something.
  const memberIds = [...new Set([me.id, ...(profiles ? profiles.keys() : [...scrums, ...tasks].map(e => e.created_by))])];
  const members = memberIds.map(id => {
    const own = tasks.filter(t => t.created_by === id && t.data.date === today);
    return {
      id,
      name: id === me.id ? me.name : profiles?.get(id)?.display_name || [...scrums, ...tasks].find(e => e.created_by === id)?.data.author || '스터디 멤버',
      avatar: profiles?.get(id)?.avatar_url,
      scrum: scrums.filter(s => s.created_by === id && s.data.date === today).at(-1),
      total: own.length,
      done: own.filter(isDone).length,
    };
  });
  const written = members.filter(m => m.scrum).length;

  const headline = left ? `오늘 할 일이 ${left}개 남았어요` : mine.length ? '오늘 할 일을 다 끝냈어요' : '오늘 할 일을 정해 볼까요?';

  return <div className={styles.home}>
    <header className={styles.top}>
      <div>
        <p className={styles.date}>{new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })}</p>
        <h2>{headline}</h2>
      </div>
      <div className={styles.quick} role="group" aria-label="빠른 등록">
        {quickAdd.map(([kind, label]) => <button type="button" key={kind} onClick={() => onAdd(kind)}><Plus size={15} />{label}</button>)}
      </div>
    </header>

    <Section title="곧 다가와요" action={{ label: '캘린더 보기', onClick: props.onOpenCalendar }}>
      <div className={styles.deadlines}>
        {scheduledEvents.map((e, i) => {
          const days = daysUntil(e.data.date, today);
          return <button type="button" key={e.id} onClick={() => onOpen(e)}
            className={`${styles.deadline} ${i === 0 ? styles.nearest : ''} ${days <= 3 ? styles.soon : ''}`}>
            <span className={styles.dday}>{days < 0 ? '진행 중' : days > 0 ? `D-${days}` : '오늘'}</span>
            <strong>{e.title}</strong>
            <span className={styles.meta}>
              <span className={`schedule-swatch schedule-tone-${scheduleTone(e)} ${styles.scheduleDot}`} aria-hidden="true" />
              {scheduleCategory(e.data.category)}, {scheduleDates(e)}
            </span>
          </button>;
        })}
        {scheduledEvents.length < upcomingLimit && <div className={styles.emptyDeadline}>
          <EmptyPanel icon={<CalendarDays size={20} />} text={scheduledEvents.length ? '다른 일정을 등록해 보세요.' : '예정된 일정이 없어요.'}>
            <button type="button" className="text-button" onClick={() => onAdd('event')}><Plus size={16} />일정 추가</button>
          </EmptyPanel>
        </div>}
      </div>
    </Section>

    <Section title="공고 마감" action={{ label: '공고 보드 보기', onClick: props.onOpenJobs }}>
      {jobDeadlines.length ? <div className={styles.entries}>
        {jobDeadlines.map(job => {
          const days = daysUntil(job.data.date, today);
          return <button type="button" key={job.id} onClick={() => onOpen(job)}
            className={`schedule-row schedule-tone-${scheduleTone(job)} ${styles.jobDeadlineRow}`}>
            <JobCompanyIcon job={job} />
            <span className={styles.jobDeadlineInfo}>
              <strong>{job.title}</strong>
              {job.data.company && <small>{job.data.company}</small>}
            </span>
            <span className={styles.jobDeadlineWhen}>
              <time dateTime={jobDeadlineDateTime(job)}>{scheduleDates(job)}</time>
              <span className={`pill${days <= 3 ? ` ${styles.jobDueSoon}` : ''}`}>{jobDeadlineCountdown(job.data.deadline, today)}</span>
              <ArrowRight size={15} className={styles.recentArrow} aria-hidden="true" />
            </span>
          </button>;
        })}
      </div> : <EmptyPanel icon={<BriefcaseBusiness size={20} />} text="다가오는 공고 마감이 없어요.">
        <button type="button" className="text-button" onClick={() => onAdd('job')}><Plus size={16} />공고 등록</button>
      </EmptyPanel>}
    </Section>

    <div className={styles.columns}>
      <Section title="오늘 스터디원은" note={`${members.length}명 중 ${written}명이 스크럼을 썼어요`}
        action={{ label: '스크럼 모두 보기', onClick: () => onOpenPlan('scrum') }}>
        <ul className={styles.members}>
          {members.map(m => <li key={m.id} className={m.scrum ? '' : styles.waiting}>
            <ProfileAvatar name={m.name} src={m.avatar} />
            <div className={styles.said}>
              <strong>{m.name}</strong>
              {m.scrum ? <ScrumBody entry={m.scrum} todayOnly onSave={m.id === me.id ? props.onSaveScrum : undefined} /> : m.id === me.id
                ? <button type="button" className="button secondary compact" onClick={() => onAdd('scrum')}>오늘 스크럼 쓰기</button>
                : <p>아직 스크럼을 쓰지 않았어요.</p>}
            </div>
            {m.total > 0 && <span className={styles.progress}>할 일 <b>{m.done}/{m.total}</b></span>}
          </li>)}
        </ul>
      </Section>

      <div className={styles.side}>
        <Section title="내 할 일" action={{ label: '플랜 보기', onClick: () => onOpenPlan('board') }}>
          {mine.length ? <div className={styles.entries}>{mine.map(t => <label key={t.id} className={styles.task}>
            <input type="checkbox" checked={isDone(t)} onChange={() => props.onToggleTask(t)} />
            <span className={styles.box} aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
            <span className={styles.taskTitle}>{t.title}</span>
            <span className={t.data.date < today ? styles.late : styles.meta}>{t.data.date < today ? `${-daysUntil(t.data.date, today)}일 지남` : resourceCategory(t.data.subject)}</span>
          </label>)}
            <button type="button" className="text-button" onClick={() => onAdd('task')}><Plus size={16} />할 일 추가</button>
          </div> : <EmptyPanel icon={<ClipboardList size={20} />} text="오늘 등록된 할 일이 없어요.">
            <button type="button" className="text-button" onClick={() => onAdd('task')}><Plus size={16} />할 일 추가</button>
          </EmptyPanel>}
        </Section>

        <Section title="새로 올라왔어요">
          {recent.length ? <div className={styles.entries}>{recent.map(e => <button type="button" key={e.id} className={styles.recent} onClick={() => onOpen(e)}>
            {e.kind === 'job' && <JobCompanyIcon job={e} size={16} />}
            <span className={styles.kind}>{e.kind === 'scrum' ? '스크럼' : props.kindLabels[e.kind] ?? '메시지'}</span>
            <span className={styles.recentTitle}>{e.title}</span>
            <ArrowRight size={15} className={styles.recentArrow} aria-hidden="true" />
          </button>)}</div> : <EmptyPanel icon={<History size={20} />} text="공고, 자료, 문서를 등록하면 여기에 보여요." />}
        </Section>
      </div>
    </div>
  </div>;
}

function Section({ title, note, action, children }: {
  title: string;
  note?: string;
  action?: { label: string; onClick: () => void };
  children: ReactNode;
}) {
  return <section className={styles.section}>
    <div className={styles.head}>
      <h3>{title}</h3>
      {note && <span>{note}</span>}
      {action && <button type="button" className="text-button" onClick={action.onClick}>
        {action.label}<ArrowRight size={15} aria-hidden="true" />
      </button>}
    </div>
    {children}
  </section>;
}

function EmptyPanel({ icon, text, children }: { icon: ReactNode; text: string; children?: ReactNode }) {
  return <div className={styles.emptyPanel}>
    <span className={styles.emptyIcon} aria-hidden="true">{icon}</span>
    <div>
      <p>{text}</p>
      {children}
    </div>
  </div>;
}
