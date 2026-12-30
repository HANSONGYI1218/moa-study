import type { Entry } from '@/lib/model';
import { resourceCategories } from '@/lib/resource-categories';

export const scheduleCategoryTones = {
  자소서: 'violet',
  포트폴리오: 'blue',
  어학: 'green',
  자격증: 'yellow',
  면접: 'pink',
  '기업 분석': 'teal',
  기타: 'slate',
} as const satisfies Record<(typeof resourceCategories)[number], string>;

export function scheduleTone(entry: Entry) {
  if (entry.kind === 'job') return 'deadline';
  const category = resourceCategories.find(name => name === entry.data.category);
  if (category) return scheduleCategoryTones[category];
  return Object.values(scheduleCategoryTones).find(tone => tone === entry.data.color) ?? 'violet';
}

export function scheduleAuthorIds(value: string | undefined): string[] {
  if (!value) return [];
  try {
    const ids: unknown = JSON.parse(value);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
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
