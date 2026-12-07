import type { Period } from '../core/api/api.models';

/** Data local no formato YYYY-MM-DD (en-CA usa exatamente esse formato). */
export function toIsoDate(date: Date): string {
  return date.toLocaleDateString('en-CA');
}

export function currentMonth(today = new Date()): Period {
  return {
    from: toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: toIsoDate(today),
  };
}

export function lastDays(days: number, today = new Date()): Period {
  const from = new Date(today);
  from.setDate(from.getDate() - (days - 1));
  return { from: toIsoDate(from), to: toIsoDate(today) };
}
