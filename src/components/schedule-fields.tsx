'use client';

import { useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { CalendarDays, ChevronDown, Users } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { ko } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import type { Member } from '@/components/member-stack';
import { ProfileAvatar } from '@/components/profile-form';
import { dateKey } from '@/lib/model';
import { resourceCategories } from '@/lib/resource-categories';
import { scheduleCategoryTones } from '@/lib/schedule';

const dateLabel = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' });
const calendarLabels = { labelPrevious: () => '이전 달', labelNext: () => '다음 달' };

function ScheduleDatePicker({ label, date, earliestDate, onSelect }: {
  label: string;
  date: Date;
  earliestDate?: Date;
  onSelect: (date: Date) => void;
}) {
  const [open, setOpen] = useState(false);

  return <div className="schedule-date-field">
    <span>{label}</span>
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger type="button" className="schedule-date-trigger" aria-label={`${label} ${dateLabel.format(date)}`}>
        <CalendarDays size={16} aria-hidden="true" />
        <span>{dateLabel.format(date)}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="schedule-date-positioner" align="start" sideOffset={6}>
          <Popover.Popup className="schedule-date-popup" initialFocus={false}>
            <Popover.Title className="sr-only">{label} 선택</Popover.Title>
            <DayPicker
              mode="single"
              required
              autoFocus
              locale={ko}
              labels={calendarLabels}
              selected={date}
              defaultMonth={date}
              startMonth={earliestDate}
              disabled={earliestDate ? { before: earliestDate } : undefined}
              modifiers={{ past: { before: new Date() } }}
              modifiersClassNames={{ past: 'schedule-date-past' }}
              navLayout="around"
              fixedWeeks
              showOutsideDays
              onSelect={nextDate => {
                onSelect(nextDate);
                setOpen(false);
              }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}

export default function ScheduleFields({ initialDate, members, currentUserId, refreshMembers }: {
  initialDate: string;
  members: Member[];
  currentUserId: string;
  refreshMembers: () => void;
}) {
  const [startDate, setStartDate] = useState(() => {
    const [year, month, day] = initialDate.split('-').map(Number);
    return new Date(year, month - 1, day);
  });
  const [endDate, setEndDate] = useState(startDate);
  const [selectedAuthors, setSelectedAuthors] = useState([currentUserId]);
  const authors = members.filter(member => selectedAuthors.includes(member.id));
  const authorNames = authors.map(member => member.name).join(', ');

  return <>
    <input type="hidden" name="date" value={dateKey(startDate)} />
    <input type="hidden" name="endDate" value={dateKey(endDate)} />
    <fieldset className="schedule-date-time">
      <legend>날짜 및 시간</legend>
      <ScheduleDatePicker label="시작일" date={startDate} onSelect={nextDate => {
        if (endDate.getTime() === startDate.getTime() || endDate < nextDate) setEndDate(nextDate);
        setStartDate(nextDate);
      }} />
      <label>시작 시간<input name="time" type="time" /></label>
      <ScheduleDatePicker label="종료일" date={endDate} earliestDate={startDate} onSelect={setEndDate} />
      <label>종료 시간<input name="endTime" type="time" /></label>
    </fieldset>
    <fieldset className="schedule-category-field">
      <legend>일정 구분</legend>
      <div className="schedule-category-options">
        {resourceCategories.map(category => <label key={category}
          className={`schedule-category-choice schedule-tone-${scheduleCategoryTones[category]}`}>
          <input type="radio" name="category" value={category} defaultChecked={category === '기타'} />
          <span className="schedule-swatch" aria-hidden="true" />{category}
        </label>)}
      </div>
    </fieldset>
    <div className="schedule-author-field">
      <span>작성자</span>
      <input type="hidden" name="authorIds" value={JSON.stringify(authors.map(member => member.id))} />
      <Popover.Root onOpenChange={open => { if (open) refreshMembers(); }}>
        <Popover.Trigger type="button" className="schedule-date-trigger schedule-author-trigger"
          aria-label={authorNames ? `작성자 선택, ${authorNames}` : '작성자 선택'}>
          <Users size={16} aria-hidden="true" />
          <span>{authorNames || '스터디 멤버 선택'}</span>
          {authors.length > 1 && <small>{authors.length}명</small>}
          <ChevronDown size={14} aria-hidden="true" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner className="schedule-date-positioner" align="start" sideOffset={6}>
            <Popover.Popup className="schedule-author-popup">
              <Popover.Title className="sr-only">작성자 선택</Popover.Title>
              {members.map(member => <label className="schedule-author-option" key={member.id}>
                <ProfileAvatar name={member.name} src={member.avatarUrl} />
                <span>{member.name}</span>
                <input type="checkbox" checked={selectedAuthors.includes(member.id)} onChange={event => {
                  const checked = event.target.checked;
                  setSelectedAuthors(previous => checked ? [...previous, member.id] : previous.filter(id => id !== member.id));
                }} />
              </label>)}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  </>;
}
