'use client';

import { useState, type FocusEvent } from 'react';
import { Popover } from '@base-ui/react/popover';
import { CalendarDays, ChevronDown, Users } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { ko } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import type { Member } from '@/components/member-stack';
import { ProfileAvatar } from '@/components/profile-form';
import { dateKey, type Entry } from '@/lib/model';
import { normalizeScheduleTime, scheduleCategories, scheduleCategory, scheduleCategoryTones, scheduleEndDate, scheduleMemberIds } from '@/lib/schedule';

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

function calendarDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatTimeField(event: FocusEvent<HTMLInputElement>) {
  const time = normalizeScheduleTime(event.currentTarget.value);
  if (time) event.currentTarget.value = time;
}

function ScheduleMemberPicker({ label, name, members, initialIds, savedNames, preserveSelection, refreshMembers }: {
  label: string;
  name: string;
  members: Member[];
  initialIds: string[];
  savedNames?: string;
  preserveSelection: boolean;
  refreshMembers: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState(initialIds);
  const [changed, setChanged] = useState(false);
  const selectedMembers = members.filter(member => selectedIds.includes(member.id));
  const names = !changed && savedNames && selectedMembers.length < selectedIds.length
    ? savedNames : selectedMembers.map(member => member.name).join(', ');

  return <div className="schedule-member-field">
    <span>{label}</span>
    {(!preserveSelection || changed) && <input type="hidden" name={name} value={JSON.stringify(selectedMembers.map(member => member.id))} />}
    <Popover.Root onOpenChange={open => { if (open) refreshMembers(); }}>
      <Popover.Trigger type="button" className="schedule-date-trigger schedule-member-trigger"
        aria-label={names ? `${label} 선택, ${names}` : `${label} 선택`}>
        <Users size={16} aria-hidden="true" />
        <span>{names || '스터디 멤버 선택'}</span>
        {selectedMembers.length > 1 && <small>{selectedMembers.length}명</small>}
        <ChevronDown size={14} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="schedule-date-positioner" align="start" sideOffset={6}>
          <Popover.Popup className="schedule-member-popup">
            <Popover.Title className="sr-only">{label} 선택</Popover.Title>
            {members.map(member => <label className="schedule-member-option" key={member.id}>
              <ProfileAvatar name={member.name} src={member.avatarUrl} />
              <span>{member.name}</span>
              <input type="checkbox" checked={selectedIds.includes(member.id)} onChange={event => {
                const checked = event.target.checked;
                setSelectedIds(previous => checked ? [...previous, member.id] : previous.filter(id => id !== member.id));
                setChanged(true);
              }} />
            </label>)}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}

export default function ScheduleFields({ initialDate, existingEvent, members, currentUserId, refreshMembers }: {
  initialDate: string;
  existingEvent?: Entry;
  members: Member[];
  currentUserId: string;
  refreshMembers: () => void;
}) {
  const [startDate, setStartDate] = useState(() => calendarDate(existingEvent?.data.date || initialDate));
  const [endDate, setEndDate] = useState(() => existingEvent?.data.date ? calendarDate(scheduleEndDate(existingEvent)) : startDate);
  const savedAuthors = scheduleMemberIds(existingEvent?.data.authorIds);
  const savedParticipants = scheduleMemberIds(existingEvent?.data.participantIds);

  return <>
    <input type="hidden" name="date" value={dateKey(startDate)} />
    <input type="hidden" name="endDate" value={dateKey(endDate)} />
    <fieldset className="schedule-date-time">
      <legend>날짜 및 시간</legend>
      <ScheduleDatePicker label="시작일" date={startDate} onSelect={nextDate => {
        if (endDate.getTime() === startDate.getTime() || endDate < nextDate) setEndDate(nextDate);
        setStartDate(nextDate);
      }} />
      <label>시작 시간<input name="time" type="text" inputMode="numeric" autoComplete="off" placeholder="09:00"
        className="schedule-time-input" defaultValue={existingEvent?.data.time} onBlur={formatTimeField} /></label>
      <ScheduleDatePicker label="종료일" date={endDate} earliestDate={startDate} onSelect={setEndDate} />
      <label>종료 시간<input name="endTime" type="text" inputMode="numeric" autoComplete="off" placeholder="10:00"
        className="schedule-time-input" defaultValue={existingEvent?.data.endTime} onBlur={formatTimeField} /></label>
    </fieldset>
    <fieldset className="schedule-category-field">
      <legend>일정 구분</legend>
      <div className="schedule-category-options">
        {scheduleCategories.map(category => <label key={category}
          className={`schedule-category-choice schedule-tone-${scheduleCategoryTones[category]}`}>
          <input type="radio" name="category" value={category} defaultChecked={category === scheduleCategory(existingEvent?.data.category)} />
          <span className="schedule-swatch" aria-hidden="true" />{category}
        </label>)}
      </div>
    </fieldset>
    <ScheduleMemberPicker label="작성자" name="authorIds" members={members}
      initialIds={savedAuthors.length ? savedAuthors : [existingEvent?.created_by ?? currentUserId]}
      savedNames={existingEvent?.data.author} preserveSelection={!!existingEvent} refreshMembers={refreshMembers} />
    <ScheduleMemberPicker label="참여 인원" name="participantIds" members={members}
      initialIds={savedParticipants} preserveSelection={!!existingEvent} refreshMembers={refreshMembers} />
  </>;
}
