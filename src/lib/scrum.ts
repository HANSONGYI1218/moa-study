import type { Entry } from '@/lib/model';

export const scrumChecklistKeys = { yesterday: 'yesterdayChecked', today: 'todayChecked' } as const;

export function scrumChecklistItems(value: string | undefined) {
  return (value ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

export function scrumCheckedIndexes(value: string | undefined) {
  if (!value) return new Set<number>();
  try {
    const indexes: unknown = JSON.parse(value);
    return new Set(Array.isArray(indexes)
      ? indexes.filter((index): index is number => Number.isInteger(index) && index >= 0)
      : []);
  } catch {
    return new Set<number>();
  }
}

export function editedScrumData(previous: Entry['data'], changes: Entry['data']) {
  const data = { ...previous, ...changes };
  for (const [field, checkedKey] of Object.entries(scrumChecklistKeys)) {
    if (data[field] === previous[field] || !previous[checkedKey]) continue;
    const originalIndexes = new Map<string, number[]>();
    scrumChecklistItems(previous[field]).forEach((item, index) => {
      const duplicates = originalIndexes.get(item) ?? [];
      duplicates.push(index);
      originalIndexes.set(item, duplicates);
    });
    const checked = scrumCheckedIndexes(previous[checkedKey]);
    const next = scrumChecklistItems(data[field]).flatMap((item, index) => {
      const previousIndex = originalIndexes.get(item)?.shift();
      return previousIndex !== undefined && checked.has(previousIndex) ? [index] : [];
    });
    data[checkedKey] = JSON.stringify(next);
  }
  return data;
}
