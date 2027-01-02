import { daysUntil, type Entry } from '@/lib/model';

export function jobDeadlineDateTime({ data }: Entry) {
  return data.deadlineTime ? `${data.deadline}T${data.deadlineTime}` : data.deadline;
}

export function jobDeadlineCountdown(deadline: string, today: string) {
  const days = daysUntil(deadline, today);
  return days > 0 ? `D-${days}` : days === 0 ? 'D-Day' : '마감';
}

export function jobRecruitmentStages(value = '') {
  return value.split(/\r?\n/).map(stage => stage.trim()).filter(Boolean);
}

export function relatedDocumentIds({ data }: Entry) {
  try {
    const ids: unknown = JSON.parse(data.documentIds ?? '[]');
    return Array.isArray(ids) ? [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0))] : [];
  } catch {
    return [];
  }
}
