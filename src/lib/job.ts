import { daysUntil, type Entry } from '@/lib/model';

export function jobDeadlineDateTime({ data }: Entry) {
  return data.deadlineTime ? `${data.deadline}T${data.deadlineTime}` : data.deadline;
}

export function jobDeadlineCountdown(deadline: string, today: string) {
  const days = daysUntil(deadline, today);
  return days > 0 ? `D-${days}` : days === 0 ? 'D-Day' : '마감';
}
