'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';

export default function ResourceCategoryPicker({ name, options, disabled, onCreate }: {
  name: string;
  options: string[];
  disabled?: boolean;
  onCreate: (name: string) => Promise<string>;
}) {
  const inputId = useId();
  const listId = inputId + '-choices';
  const menu = useRef<HTMLUListElement>(null);
  const [selected, setSelected] = useState(options[0]);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(-1);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const term = query.trim();
  const normalized = term.toLowerCase();
  const choices = options.filter(option => option.toLowerCase().includes(normalized));
  const existing = options.find(option => option.toLowerCase() === normalized);
  const canCreate = !!term && term !== '전체' && !existing;
  const count = choices.length + Number(canCreate);

  function open() {
    if (expanded || disabled) return;
    setQuery('');
    setError('');
    setActive(-1);
    setExpanded(true);
  }

  function select(value: string) {
    setSelected(value);
    setExpanded(false);
    setActive(-1);
  }

  async function create() {
    if (!canCreate || creating || disabled) return;
    setCreating(true);
    setError('');
    try {
      select(await onCreate(term));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '구분을 저장하지 못했어요.');
    } finally {
      setCreating(false);
    }
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || creating) return;
    if (event.key === 'Escape' && expanded) {
      event.preventDefault();
      event.stopPropagation();
      setExpanded(false);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
      const length = expanded ? count : options.length;
      if (!length) return;
      const next = !expanded || active < 0
        ? (event.key === 'ArrowDown' ? 0 : length - 1)
        : (active + (event.key === 'ArrowDown' ? 1 : -1) + length) % length;
      setActive(next);
      menu.current?.children[next]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (!expanded) {
      open();
    } else if (active >= 0 && active < choices.length) {
      select(choices[active]);
    } else if (existing) {
      select(existing);
    } else if (canCreate) {
      void create();
    }
  }

  return <div className="category-picker" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget) && !creating) setExpanded(false);
  }}>
    <label htmlFor={inputId}>자료 구분</label>
    <input type="hidden" name={name} value={selected} />
    <div className="category-control">
      <input id={inputId} role="combobox" aria-expanded={expanded} aria-autocomplete="list"
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && active >= 0 && active < count ? `${listId}-${active}` : undefined}
        autoComplete="off" maxLength={40} value={expanded ? query : selected}
        placeholder={expanded ? '구분 검색 또는 만들기' : undefined}
        disabled={disabled && !creating} readOnly={creating}
        onFocus={open} onClick={open} onKeyDown={handleKey}
        onChange={event => {
          setQuery(event.target.value);
          setExpanded(true);
          setActive(-1);
          setError('');
        }}
      />
      <ChevronDown size={16} aria-hidden="true" />
    </div>
    {expanded && <div className="category-menu">
      <ul ref={menu} id={listId} role="listbox" aria-label="자료 구분 목록" aria-busy={creating}>
        {choices.map((option, index) => <li key={option} id={`${listId}-${index}`}
          role="option" aria-selected={selected === option} data-active={active === index}
          onPointerDown={event => event.preventDefault()}
          onClick={() => { if (!creating) select(option); }}
        >
          <span>{option}</span>{selected === option && <Check size={16} />}
        </li>)}
        {canCreate && <li id={`${listId}-${choices.length}`} role="option" aria-selected={false}
          aria-disabled={creating} className="category-create" data-active={active === choices.length}
          onPointerDown={event => event.preventDefault()} onClick={() => void create()}
        >
          <Plus size={16} /><span>{creating ? '만드는 중…' : `“${term}” 만들기`}</span>
        </li>}
      </ul>
      {!count && <p className="category-feedback">선택할 수 있는 구분이 없어요.</p>}
      {error && <p className="category-feedback category-error" role="alert">{error}</p>}
    </div>}
  </div>;
}
