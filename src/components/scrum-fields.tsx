'use client';

import { useRef, useState } from 'react';
import { CircleAlert, History, ListTodo } from 'lucide-react';
import type { Entry } from '@/lib/model';
import { scrumCheckedIndexes, scrumChecklistItems, scrumChecklistKeys } from '@/lib/scrum';

const fields = [
  { name: 'yesterday', label: '어제 한 일', Icon: History },
  { name: 'today', label: '오늘 할 일', Icon: ListTodo },
  { name: 'blocker', label: '막힌 점', Icon: CircleAlert },
] as const;

export function ScrumFields({ data, disabled }: { data?: Entry['data']; disabled: boolean }) {
  return fields.map(({ name, label, Icon }) => <label key={name}>
    <span className="scrum-field-title"><Icon size={15} aria-hidden="true" />{label}</span>
    <textarea name={name} maxLength={5000} disabled={disabled} defaultValue={data?.[name]}
      placeholder={name === 'blocker' ? undefined : '한 줄에 한 항목씩 입력해 주세요'} />
  </label>);
}

export default function ScrumBody({ entry, onSave, todayOnly = false }: {
  entry: Entry;
  onSave?: (entry: Entry, data: Entry['data']) => Promise<void>;
  todayOnly?: boolean;
}) {
  const inFlight = useRef(false);
  const [saving, setSaving] = useState(false);

  async function setChecked(key: string, index: number, checked: boolean) {
    if (!onSave || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const indexes = scrumCheckedIndexes(entry.data[key]);
      if (checked) indexes.add(index);
      else indexes.delete(index);
      await onSave(entry, { ...entry.data, [key]: JSON.stringify([...indexes]) });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function checklist(field: keyof typeof scrumChecklistKeys, emptyText = '—') {
    const items = scrumChecklistItems(entry.data[field]);
    if (!items.length) return <p>{emptyText}</p>;
    const key = scrumChecklistKeys[field];
    const checked = scrumCheckedIndexes(entry.data[key]);
    return <ul className="scrum-checklist" aria-busy={saving}>
      {items.map((item, index) => <li key={index}>
        <label>
          <input type="checkbox" checked={checked.has(index)} disabled={!onSave || saving}
            onChange={event => void setChecked(key, index, event.target.checked)} />
          <span>{item}</span>
        </label>
      </li>)}
    </ul>;
  }

  if (todayOnly) return checklist('today', entry.title);

  return <div className="scrum-body">
    {fields.map(({ name, label, Icon }) => <div key={name}>
      <h4 className="scrum-field-title"><Icon size={15} aria-hidden="true" />{label}</h4>
      {name === 'blocker' ? <p>{entry.data.blocker || '없어요'}</p> : checklist(name)}
    </div>)}
  </div>;
}
