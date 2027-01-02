'use client';

import { useRef, useState } from 'react';
import { CircleAlert, History, ListTodo } from 'lucide-react';
import type { Entry } from '@/lib/model';
import { editedScrumData, scrumCheckedIndexes, scrumChecklistItems, scrumChecklistKeys } from '@/lib/scrum';

const fields = [
  { name: 'yesterday', label: '어제 한 일', Icon: History },
  { name: 'today', label: '오늘 할 일', Icon: ListTodo },
  { name: 'blocker', label: '막힌 점', Icon: CircleAlert },
] as const;

export function ScrumFields({ entry, previous, disabled }: { entry?: Entry; previous?: Entry; disabled: boolean }) {
  return fields.map(({ name, label, Icon }) => {
    if (name === 'yesterday' && previous?.data.today?.trim()) {
      return <CarriedScrumChecklist key={name} previous={previous} disabled={disabled} />;
    }
    return <label key={name}>
      <span className="scrum-field-title"><Icon size={15} aria-hidden="true" />{label}</span>
      <textarea name={name} maxLength={5000} disabled={disabled} defaultValue={entry?.data[name]}
        placeholder={name === 'blocker' ? undefined : '한 줄에 한 항목씩 입력해 주세요'} />
    </label>;
  });
}

function ScrumChecklist({ items, checked, onChange, saving = false }: {
  items: string[];
  checked: Set<number>;
  onChange?: (index: number, checked: boolean) => void;
  saving?: boolean;
}) {
  return <ul className="scrum-checklist" aria-busy={saving}>
    {items.map((item, index) => <li key={index}>
      <label>
        <input type="checkbox" checked={checked.has(index)} disabled={!onChange || saving}
          onChange={event => onChange?.(index, event.target.checked)} />
        <span>{item}</span>
      </label>
    </li>)}
  </ul>;
}

function CarriedScrumChecklist({ previous, disabled }: { previous: Entry; disabled: boolean }) {
  const [checklist, setChecklist] = useState<Entry['data']>(() => ({
    yesterday: previous.data.today,
    yesterdayChecked: JSON.stringify([...scrumCheckedIndexes(previous.data.todayChecked)]),
  }));
  const [draft, setDraft] = useState<string | null>(null);
  const data = draft === null ? checklist : editedScrumData(checklist, { yesterday: draft });
  const items = scrumChecklistItems(data.yesterday);
  const checked = scrumCheckedIndexes(data.yesterdayChecked);

  function toggleEditing() {
    if (draft === null) {
      setDraft(checklist.yesterday);
    } else {
      setChecklist(data);
      setDraft(null);
    }
  }

  return <fieldset className="scrum-yesterday-field">
    <legend className="scrum-field-title"><History size={15} aria-hidden="true" />어제 한 일</legend>
    <button type="button" className="text-button" onClick={toggleEditing} disabled={disabled}>
      {draft === null ? '내용 수정' : '수정 완료'}
    </button>
    {draft !== null ? <textarea aria-label="어제 한 일" maxLength={5000} value={draft} disabled={disabled}
      onChange={event => setDraft(event.target.value)} /> : items.length ? <ScrumChecklist items={items} checked={checked}
        saving={disabled} onChange={(index, value) => {
          if (value) checked.add(index);
          else checked.delete(index);
          setChecklist({ ...checklist, yesterdayChecked: JSON.stringify([...checked]) });
        }} /> : <p>—</p>}
    <input type="hidden" name="yesterday" value={data.yesterday} />
    <input type="hidden" name="yesterdayChecked" value={data.yesterdayChecked} />
  </fieldset>;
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
    return <ScrumChecklist items={items} checked={checked} saving={saving}
      onChange={onSave ? (index, value) => void setChecked(key, index, value) : undefined} />;
  }

  if (todayOnly) return checklist('today', entry.title);

  return <div className="scrum-body">
    {fields.map(({ name, label, Icon }) => <div key={name}>
      <h4 className="scrum-field-title"><Icon size={15} aria-hidden="true" />{label}</h4>
      {name === 'blocker' ? <p>{entry.data.blocker || '없어요'}</p> : checklist(name)}
    </div>)}
  </div>;
}
