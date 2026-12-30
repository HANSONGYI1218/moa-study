import type { Entry } from '@/lib/model';

export const scheduleColors = [
  { value: 'violet', label: '보라' },
  { value: 'blue', label: '파랑' },
  { value: 'green', label: '초록' },
  { value: 'yellow', label: '노랑' },
  { value: 'pink', label: '분홍' },
] as const;

export function eventColor(value: string | undefined) {
  return scheduleColors.find(color => color.value === value) ?? scheduleColors[0];
}

export function scheduleEndDate(entry: Entry) {
  const { date, endDate } = entry.data;
  return entry.kind === 'event' && endDate && endDate >= date ? endDate : date;
}

export function scheduleDates(entry: Entry, format: 'short' | 'full' = 'short') {
  const { date, time } = entry.data;
  const end = scheduleEndDate(entry);
  const endTime = entry.kind === 'event' ? entry.data.endTime : undefined;
  const label = (day: string) => format === 'full' ? day : `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`;
  const first = label(date) + (time ? ' ' + time : '');
  if (end > date) return `${first} ~ ${label(end)}${endTime ? ` ${endTime}` : ''}`;
  if (!endTime) return first;
  return time ? `${first}–${endTime}` : `${first} ${endTime} 종료`;
}
