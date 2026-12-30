'use client';

import { useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { ko } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import { dateKey } from '@/lib/model';
import { scheduleColors } from '@/lib/schedule';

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

export default function ScheduleFields({ initialDate }: { initialDate: string }) {
  const [startDate, setStartDate] = useState(() => {
    const [year, month, day] = initialDate.split('-').map(Number);
    return new Date(year, month - 1, day);
  });
  const [endDate, setEndDate] = useState(startDate);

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
    <label>분류<select name="category"><option>스터디</option><option>시험</option><option>면접</option><option>기타</option></select></label>
    <fieldset className="schedule-color-field">
      <legend>일정 색상</legend>
      <div className="schedule-color-options">
        {scheduleColors.map(color => <label key={color.value}
          className={`schedule-color-choice schedule-tone-${color.value}`}>
          <input type="radio" name="color" value={color.value} defaultChecked={color.value === 'violet'} />
          <span className="schedule-swatch" aria-hidden="true" />{color.label}
        </label>)}
      </div>
    </fieldset>
  </>;
}
