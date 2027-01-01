'use client';

import { useRef, useState } from 'react';
import { CircleAlert, History, ListTodo } from 'lucide-react';
import type { Entry } from '@/lib/model';
import { scrumCheckedIndexes, scrumChecklistItems, scrumChecklistKeys } from '@/lib/scrum';

const fields = [
  { name: 'yesterday', label: '어제 한 일', Icon: History, checkedKey: scrumChecklistKeys.yesterday },
  { name: 'today', label: '오늘 할 일', Icon: ListTodo, checkedKey: scrumChecklistKeys.today },
  { name: 'blocker', label: '막힌 점', Icon: CircleAlert, checkedKey: null },
] as const;

export function ScrumFields({ entry, disabled }: { entry?: Entry; disabled: boolean }) {
  return fields.map(({ name, label, Icon, checkedKey }) => <label key={name}>
    <span className="scrum-field-title"><Icon size={15} aria-hidden="true" />{label}</span>
    <textarea name={name} maxLength={5000} disabled={disabled} defaultValue={entry?.data[name]}
      placeholder={checkedKey ? '한 줄에 한 항목씩 입력해 주세요' : undefined} />
  </label>);
}

export default function ScrumBody({ entry, onSave }: {
  entry: Entry;
  onSave?: (data: Entry['data']) => Promise<void>;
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
      await onSave({ ...entry.data, [key]: JSON.stringify([...indexes]) });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return <div className="scrum-body" aria-busy={saving}>
    {fields.map(({ name, label, Icon, checkedKey }) => {
      const content = entry.data[name];
      const items = checkedKey ? scrumChecklistItems(content) : [];
      const checked = scrumCheckedIndexes(checkedKey ? entry.data[checkedKey] : undefined);
      return <div key={name}>
        <h4 className="scrum-field-title"><Icon size={15} aria-hidden="true" />{label}</h4>
        {checkedKey ? (items.length ? <ul className="scrum-checklist">
          {items.map((item, index) => <li key={index}>
            <label>
              <input type="checkbox" checked={checked.has(index)} disabled={!onSave || saving}
                onChange={event => void setChecked(checkedKey, index, event.target.checked)} />
              <span>{item}</span>
            </label>
          </li>)}
        </ul> : <p>—</p>) : <p>{content || '없어요'}</p>}
      </div>;
    })}
  </div>;
}
