import { ValidationError } from '../../../shared/domain/errors.js';

/** Meta mensal de faturamento de um vendedor. */
export interface SalesGoal {
  employeeId: string;
  /** Primeiro dia do mês, YYYY-MM-01. */
  month: string;
  targetCents: number;
  setBy: string | null;
  updatedAt: Date;
}

const MAX_TARGET_CENTS = 100_000_000_00; // R$ 100 milhões: evita erro de digitação absurdo

/** "2026-12" ou "2026-12-01" -> "2026-12-01". */
export function toGoalMonth(value: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])(?:-01)?$/.exec(value.trim());
  if (!match) {
    throw new ValidationError('Mês inválido. Use o formato AAAA-MM.');
  }
  return `${match[1]}-${match[2]}-01`;
}

export function createGoal(input: { employeeId: string; month: string; targetCents: number; setBy: string }): SalesGoal {
  if (!Number.isInteger(input.targetCents) || input.targetCents <= 0 || input.targetCents > MAX_TARGET_CENTS) {
    throw new ValidationError('A meta deve ser um valor positivo em centavos.');
  }
  return {
    employeeId: input.employeeId,
    month: toGoalMonth(input.month),
    targetCents: input.targetCents,
    setBy: input.setBy,
    updatedAt: new Date(),
  };
}
