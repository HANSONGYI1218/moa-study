'use client';

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowDown, Inbox, MessagesSquare, Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import { ProfileAvatar } from '@/components/profile-form';
import { type Room, roomNameLimit } from '@/lib/chat';
import { type Entry, dateKey } from '@/lib/model';

const pageSize = 200;

type Author = { name: string; avatarUrl?: string };

export default function Chat({ rooms, room, messages, unread, currentUserId, status, scope, drafts, authorOf, onSelect, onCreateRoom, onRenameRoom, onDeleteRoom, onSend }: {
  rooms: Room[];
  room: Room;
  /** Messages of the selected room, oldest first. */
  messages: Entry[];
  unread: Map<string, number>;
  currentUserId: string;
  status: string;
  /** Workspace the rooms belong to; every workspace has a room with the default id. */
  scope: string;
  /** Unsent text per room, kept by the page so that it survives leaving the chat. */
  drafts: Map<string, string>;
  authorOf: (entry: Entry) => Author;
  onSelect: (id: string) => void;
  /** Resolves to an error message, or nothing on success. */
  onCreateRoom: (name: string) => Promise<string | void>;
  onRenameRoom: (room: Room, name: string) => Promise<string | void>;
  onDeleteRoom: (room: Room) => Promise<string | void>;
  onSend: (text: string) => Promise<boolean>;
}) {
  const conversation = `${scope}:${room.id}`;
  return <div className="messenger">
    <aside className="chat-rooms" aria-label="채팅방">
      <RoomCreator onCreate={onCreateRoom} />
      <div className="chat-room-list">
        {rooms.map(({ id, name }) => {
          const count = unread.get(id) ?? 0;
          return <button type="button" key={id} className={`chat-room ${id === room.id ? 'active' : ''}`} aria-current={id === room.id ? 'true' : undefined} onClick={() => onSelect(id)}>
            <MessagesSquare size={17} aria-hidden="true" /><strong>{name}</strong>
            {count > 0 && <UnreadBadge count={count} />}
          </button>;
        })}
      </div>
    </aside>
    <Conversation key={conversation} room={room} messages={messages} currentUserId={currentUserId} status={status} authorOf={authorOf} onSend={onSend}
      onRename={name => onRenameRoom(room, name)} onDelete={() => onDeleteRoom(room)}
      initialDraft={drafts.get(conversation) ?? ''} onDraft={text => drafts.set(conversation, text)} />
  </div>;
}

function Conversation({ room, messages, currentUserId, status, authorOf, onSend, onRename, onDelete, initialDraft, onDraft }: {
  room: Room; messages: Entry[]; currentUserId: string; status: string;
  authorOf: (entry: Entry) => Author; onSend: (text: string) => Promise<boolean>;
  onRename: (name: string) => Promise<string | void>; onDelete: () => Promise<string | void>;
  initialDraft: string; onDraft: (text: string) => void;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [sending, setSending] = useState(false);
  const [limit, setLimit] = useState(pageSize);
  const [hasNew, setHasNew] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const heightBelow = useRef<number | null>(null);
  const text = useRef(initialDraft);
  const last = messages.at(-1);
  const shown = messages.slice(-limit);

  function write(value: string) {
    text.current = value;
    setDraft(value);
    onDraft(value);
  }

  function scrollToEnd() {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
    atBottom.current = true;
    setHasNew(false);
  }

  // Follow new messages, unless the reader has scrolled up to older ones.
  useLayoutEffect(() => {
    if (!last) return;
    if (atBottom.current || last.created_by === currentUserId) scrollToEnd();
    else setHasNew(true);
  }, [last?.id, last?.created_by, currentUserId]);

  // Keep the same message in view when older ones are added above it.
  useLayoutEffect(() => {
    if (list.current && heightBelow.current !== null) list.current.scrollTop = list.current.scrollHeight - heightBelow.current;
    heightBelow.current = null;
  }, [limit]);

  // Stay at the end when the list changes size, for example when a phone keyboard opens.
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const observer = new ResizeObserver(() => { if (atBottom.current) element.scrollTop = element.scrollHeight; });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true);
    write('');
    // Put the text back if it failed, ahead of anything typed since.
    if (!await onSend(message)) write(text.current ? `${message}\n${text.current}` : message);
    setSending(false);
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter also confirms a Korean syllable being composed; 229 covers Safari.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return <section className="chat-panel">
    <RoomHead room={room} status={status} onRename={onRename} onDelete={onDelete} />
    <div className="messages-frame">
      <div className="messages" role="log" aria-label="채팅 메시지" tabIndex={0} ref={list} onScroll={event => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
        atBottom.current = scrollHeight - scrollTop - clientHeight < 60;
        if (atBottom.current) setHasNew(false);
      }}>
        {messages.length > limit && <button type="button" className="older-messages" onClick={() => {
          if (list.current) heightBelow.current = list.current.scrollHeight - list.current.scrollTop;
          setLimit(limit + pageSize);
        }}>이전 메시지 보기</button>}
        {shown.map((message, index) => {
          const author = authorOf(message);
          const sent = new Date(message.created_at);
          const newDay = index === 0 || dateKey(sent) !== dateKey(new Date(shown[index - 1].created_at));
          return <Fragment key={message.id}>
            {newDay && <div className="message-day">{sent.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })}</div>}
            <div className={`message ${message.created_by === currentUserId ? 'mine' : ''}`}>
              <ProfileAvatar name={author.name} src={author.avatarUrl} />
              <div><small>{author.name} <time dateTime={message.created_at}>{sent.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</time></small><p><Linked text={message.title} /></p></div>
            </div>
          </Fragment>;
        })}
        {!messages.length && <div className="empty"><Inbox size={24} /><p>첫 메시지를 남겨 보세요.</p></div>}
      </div>
      {hasNew && <button type="button" className="new-messages" onClick={scrollToEnd}>새 메시지<ArrowDown size={15} aria-hidden="true" /></button>}
    </div>
    <form onSubmit={submit} className="chat-input">
      <textarea rows={1} aria-label="메시지" value={draft} onChange={event => write(event.target.value)} onKeyDown={sendOnEnter} placeholder="메시지를 입력하세요" maxLength={5000} />
      <button className="button" disabled={sending || !draft.trim()} aria-label="메시지 보내기"><Send size={18} /></button>
    </form>
  </section>;
}

function RoomHead({ room, status, onRename, onDelete }: {
  room: Room; status: string; onRename: (name: string) => Promise<string | void>; onDelete: () => Promise<string | void>;
}) {
  const [mode, setMode] = useState<'view' | 'rename' | 'delete'>('view');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function show(next: typeof mode) { setMode(next); setName(room.name); setError(''); }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const problem = await (mode === 'rename' ? onRename(name.trim()) : onDelete());
    setSaving(false);
    if (problem) setError(problem); else show('view');
  }

  if (mode === 'view') return <div className="panel-head">
    <h3>{room.name}</h3>
    <div className="room-actions">
      <span className="pill">{status}</span>
      {room.mine && <>
        <button type="button" className="icon-button" aria-label="채팅방 이름 변경" title="이름 변경" onClick={() => show('rename')}><Pencil size={16} /></button>
        <button type="button" className="icon-button" aria-label="채팅방 삭제" title="삭제" onClick={() => show('delete')}><Trash2 size={16} /></button>
      </>}
    </div>
  </div>;

  return <form className="panel-head room-edit" onSubmit={submit} onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) show('view'); }}>
    {mode === 'rename'
      ? <input autoFocus aria-label="채팅방 이름" value={name} maxLength={roomNameLimit} aria-invalid={error ? true : undefined}
          onChange={event => { setName(event.target.value); setError(''); }} />
      : <p><strong>‘{room.name}’ 방을 삭제할까요?</strong> 모든 멤버에게서 방과 대화가 사라져요.</p>}
    <div className="room-actions">
      <button type="button" className="button secondary compact" autoFocus={mode === 'delete'} disabled={saving} onClick={() => show('view')}>취소</button>
      <button className={`button compact ${mode === 'delete' ? 'danger' : ''}`} disabled={saving || (mode === 'rename' && !name.trim())}>{mode === 'rename' ? '저장' : '삭제'}</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}

/** Message text with web addresses turned into links. */
function Linked({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"']+)/).map((part, index) => {
    if (index % 2 === 0) return part;
    const url = part.replace(/[.,!?;:)\]]+$/, '');
    return <Fragment key={index}><a href={url} target="_blank" rel="noopener noreferrer">{url}</a>{part.slice(url.length)}</Fragment>;
  });
}

function RoomCreator({ onCreate }: { onCreate: (name: string) => Promise<string | void> }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function close() { setOpen(false); setName(''); setError(''); }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const problem = await onCreate(name.trim());
    setSaving(false);
    if (problem) setError(problem); else close();
  }

  return <>
    <div className="chat-rooms-head">
      <h3>채팅방</h3>
      <button type="button" className="icon-button" aria-label={open ? '채팅방 추가 취소' : '채팅방 추가'} aria-expanded={open} onClick={() => open ? close() : setOpen(true)}>
        {open ? <X size={18} /> : <Plus size={18} />}
      </button>
    </div>
    {open && <form className="room-form" onSubmit={submit}>
      <input autoFocus aria-label="새 채팅방 이름" placeholder="채팅방 이름" value={name} maxLength={roomNameLimit} aria-invalid={error ? true : undefined}
        onChange={event => { setName(event.target.value); setError(''); }} onKeyDown={event => { if (event.key === 'Escape') close(); }} />
      <button className="button compact" disabled={saving || !name.trim()}>추가</button>
      {error && <p role="alert">{error}</p>}
    </form>}
  </>;
}

export function UnreadBadge({ count }: { count: number }) {
  return <span className="unread" aria-label={`읽지 않은 메시지 ${count}개`}>{count > 99 ? '99+' : count}</span>;
}

/** Notice at the bottom right of the page for a message someone else just sent. */
export function ChatNotice({ message, author, roomName, paused, onOpen, onClose }: {
  message: Entry; author: Author; roomName: string;
  /** Stops the countdown, so a notice that arrives in a hidden tab is still there on return. */
  paused: boolean; onOpen: () => void; onClose: () => void;
}) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => close.current(), 7000);
    return () => clearTimeout(timer);
  }, [message.id, paused]);

  return <div className="chat-notice" role="status">
    <button type="button" className="chat-notice-open" onClick={onOpen}>
      <ProfileAvatar name={author.name} src={author.avatarUrl} />
      <span><strong>{author.name}<small>{roomName}</small></strong><span className="chat-notice-text">{message.title}</span></span>
    </button>
    <button type="button" className="icon-button" aria-label="알림 닫기" onClick={onClose}><X size={18} /></button>
  </div>;
}
