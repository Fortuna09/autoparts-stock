import { ValidationError } from '../../../shared/domain/errors.js';
import type { Period } from './ports/report-queries.js';

const MAX_RANGE_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Data de "hoje" no fuso da loja (e não no fuso do servidor). */
export function todayIn(timezone: string): string {
  // en-CA formata como YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
}

/** Sem filtros, o padrão é o mês corrente até hoje. */
export function resolvePeriod(input: Partial<Period>, today: string): Period {
  const to = input.to ?? today;
  const from = input.from ?? `${to.slice(0, 7)}-01`;

  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS;
  if (days < 0) {
    throw new ValidationError('A data inicial deve ser anterior ou igual à data final.');
  }
  if (days > MAX_RANGE_DAYS) {
    throw new ValidationError(`O período máximo do relatório é de ${MAX_RANGE_DAYS} dias.`);
  }
  return { from, to };
}
