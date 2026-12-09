import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReportQueries, SellerMonth } from '../ports/report-queries.js';
import { GetSellerPerformanceUseCase } from './get-seller-performance.js';

const month = (m: string, targetCents: number | null, revenueCents: number): SellerMonth => ({
  month: m,
  targetCents,
  revenueCents,
  salesCount: 1,
  commissionCents: Math.round(revenueCents * 0.05),
});

function queriesReturning(rows: SellerMonth[] | null): ReportQueries {
  return { sellerMonthly: async () => rows } as unknown as ReportQueries;
}

describe('GetSellerPerformanceUseCase', () => {
  beforeEach(() => {
    // 10/12/2026 ao meio-dia em São Paulo: dezembro tem 31 dias, restam 22 (contando hoje).
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T15:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('calcula progresso, quanto falta, média diária necessária e projeção do mês', async () => {
    const useCase = new GetSellerPerformanceUseCase(
      queriesReturning([month('2026-10', 1_000_000, 1_200_000), month('2026-11', 1_000_000, 800_000), month('2026-12', 2_000_000, 500_000)]),
      'America/Sao_Paulo',
    );

    const result = await useCase.execute('user-1');

    expect(result.current).toMatchObject({
      month: '2026-12',
      progress: 0.25,
      remainingCents: 1_500_000,
      daysLeft: 22,
      dailyNeededCents: Math.ceil(1_500_000 / 22),
      projectedRevenueCents: Math.round((500_000 / 10) * 31),
    });
    expect(result.history.map((m) => m.month)).toEqual(['2026-10', '2026-11']);
    expect(result.goalsHit).toEqual({ hit: 1, withGoal: 2 });
  });

  it('sem meta no mês: sem progresso nem média necessária', async () => {
    const useCase = new GetSellerPerformanceUseCase(queriesReturning([month('2026-12', null, 300_000)]), 'America/Sao_Paulo');

    const { current } = await useCase.execute('user-1');

    expect(current.progress).toBeNull();
    expect(current.dailyNeededCents).toBeNull();
  });

  it('meta batida: nada falta', async () => {
    const useCase = new GetSellerPerformanceUseCase(queriesReturning([month('2026-12', 100_000, 150_000)]), 'America/Sao_Paulo');

    const { current } = await useCase.execute('user-1');

    expect(current.progress).toBe(1.5);
    expect(current.remainingCents).toBe(0);
    expect(current.dailyNeededCents).toBeNull();
  });

  it('login sem funcionário ligado responde 404', async () => {
    const useCase = new GetSellerPerformanceUseCase(queriesReturning(null), 'America/Sao_Paulo');
    await expect(useCase.execute('user-x')).rejects.toThrow(/Funcionário/);
  });
});
