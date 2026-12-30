'use client';

import { useState } from 'react';
import { scheduleColors } from '@/lib/schedule';

export default function ScheduleFields({ initialDate }: { initialDate: string }) {
  const [startDate, setStartDate] = useState(initialDate);
  const [endDate, setEndDate] = useState(initialDate);

  return <>
    <div className="form-row">
      <label>시작일<input name="date" type="date" value={startDate} required onChange={event => {
        const next = event.target.value;
        if (next && (endDate === startDate || endDate < next)) setEndDate(next);
        setStartDate(next);
      }} /></label>
      <label>종료일<input name="endDate" type="date" value={endDate} min={startDate || undefined}
        onChange={event => setEndDate(event.target.value)} required /></label>
    </div>
    <div className="form-row">
      <label>시작 시간<input name="time" type="time" /></label>
      <label>분류<select name="category"><option>스터디</option><option>시험</option><option>면접</option><option>기타</option></select></label>
    </div>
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
