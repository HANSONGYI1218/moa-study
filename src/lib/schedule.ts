import type { Entry } from '@/lib/model';

export const scheduleCategories = ['스터디', '면접', '데드라인', '기타'] as const;

export const scheduleCategoryTones = {
  스터디: 'violet',
  면접: 'pink',
  데드라인: 'deadline',
  기타: 'slate',
} as const satisfies Record<(typeof scheduleCategories)[number], string>;

export function scheduleCategory(value: string | undefined) {
  if (value === '공고 마감') return '데드라인';
  if (value === '시험' || value === '어학' || value === '자격증') return '스터디';
  return scheduleCategories.find(category => category === value) ?? '기타';
}

export function scheduleTone(entry: Entry) {
  return entry.kind === 'job' ? scheduleCategoryTones.데드라인 : scheduleCategoryTones[scheduleCategory(entry.data.category)];
}

export function normalizeScheduleTime(value: string | undefined) {
  const match = /^([01]?\d|2[0-3]):?([0-5]\d)$/.exec(value?.trim() ?? '');
  if (!match) return undefined;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function scheduleMemberIds(value: string | undefined): string[] {
  if (!value) return [];
  try {
    const ids: unknown = JSON.parse(value);
    return Array.isArray(ids) ? [...new Set(ids.filter((id): id is string => typeof id === 'string'))] : [];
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
