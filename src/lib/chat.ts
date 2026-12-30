'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Entry } from '@/lib/model';

/** The default room. Its messages carry no data.room, like those sent before rooms existed. */
export const LOUNGE = 'lounge';
export const roomNameLimit = 30;
/** mine: created by the current user, the only one the database lets rename or delete it. */
export type Room = { id: string; name: string; mine: boolean };

/** Rooms are stored as message entries with data.type 'room', so the entries table needs no new kind. */
export const isRoom = (entry: Entry) => entry.kind === 'message' && entry.data.type === 'room';
/**
 * Deleting a room marks it instead of removing the row: members get updates live, but a removed
 * row carries no workspace_id for their realtime filter to match. Its messages are then hidden.
 */
export const isDeletedRoom = (entry: Entry) => isRoom(entry) && entry.data.deleted === 'true';
export const isMessage = (entry: Entry) => entry.kind === 'message' && !isRoom(entry);
export const roomOf = (message: Entry) => message.data.room || LOUNGE;

/** Adds an entry to a list ordered by time, or replaces the copy already there. */
export function upsert(list: Entry[], entry: Entry) {
  if (list.some(item => item.id === entry.id)) return list.map(item => item.id === entry.id ? entry : item);
  const time = Date.parse(entry.created_at);
  let index = list.length;
  while (index > 0 && Date.parse(list[index - 1].created_at) > time) index--;
  return [...list.slice(0, index), entry, ...list.slice(index)];
}

type ReadState = { since: string; rooms: Record<string, string> };

function loadReadState(key: string): ReadState {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (typeof saved?.since === 'string' && saved.rooms && typeof saved.rooms === 'object') return saved;
  } catch { /* Start fresh below. */ }
  return { since: new Date().toISOString(), rooms: {} };
}

/** Whether the tab is on screen; a hidden tab must not mark messages as read. */
export function usePageVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const sync = () => setVisible(document.visibilityState === 'visible');
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);
  return visible;
}

/** Unread counts per room, remembered in this browser. openRoom is the room on screen, if any. */
export function useUnread(messages: Entry[], userId: string | undefined, workspaceId: string | undefined, openRoom: string | null) {
  const key = userId && workspaceId ? `moa-chat-read:${userId}:${workspaceId}` : null;
  const [read, setRead] = useState<{ key: string; state: ReadState } | null>(null);

  useEffect(() => {
    if (key) setRead({ key, state: loadReadState(key) });
  }, [key]);

  useEffect(() => {
    if (!read) return;
    try { localStorage.setItem(read.key, JSON.stringify(read.state)); } catch { /* Counts last for this session only. */ }
  }, [read]);

  const state = read && read.key === key ? read.state : null;

  useEffect(() => {
    if (!state || !openRoom) return;
    let newest = state.rooms[openRoom] ?? state.since;
    for (const message of messages) {
      if (roomOf(message) === openRoom && Date.parse(message.created_at) > Date.parse(newest)) newest = message.created_at;
    }
    if (newest === (state.rooms[openRoom] ?? state.since)) return;
    setRead(current => current && { ...current, state: { ...current.state, rooms: { ...current.state.rooms, [openRoom]: newest } } });
  }, [messages, openRoom, state]);

  return useMemo(() => {
    const counts = new Map<string, number>();
    if (!state) return counts;
    for (const message of messages) {
      const room = roomOf(message);
      if (message.created_by === userId || room === openRoom) continue;
      if (Date.parse(message.created_at) > Date.parse(state.rooms[room] ?? state.since)) counts.set(room, (counts.get(room) ?? 0) + 1);
    }
    return counts;
  }, [messages, openRoom, state, userId]);
}
