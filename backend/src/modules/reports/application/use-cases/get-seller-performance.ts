import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { ReportQueries, SellerMonth } from '../ports/report-queries.js';
import { todayIn } from '../period.js';

export interface GoalProgress extends SellerMonth {
  /** Fração da meta já vendida (0.5 = 50%); null sem meta. Pode passar de 1 (meta batida). */
  progress: number | null;
  /** Quanto falta para a meta (0 se batida); null sem meta. */
  remainingCents: number | null;
}

export interface SellerPerformance {
  current: GoalProgress & {
    /** Dias que ainda restam no mês, contando hoje. */
    daysLeft: number;
    /** Média por dia necessária para bater a meta no tempo que resta; null sem meta ou já batida. */
    dailyNeededCents: number | null;
    /** Faturamento projetado para o fim do mês, no ritmo atual. */
    projectedRevenueCents: number;
  };
  /** Meses anteriores, do mais antigo ao mais recente (sem o mês corrente). */
  history: GoalProgress[];
  /** Meses com meta (fechados) e quantos deles a meta foi batida. */
  goalsHit: { hit: number; withGoal: number };
}

const MONTHS = 6;

function withProgress(month: SellerMonth): GoalProgress {
  const { targetCents, revenueCents } = month;
  return {
    ...month,
    progress: targetCents ? revenueCents / targetCents : null,
    remainingCents: targetCents ? Math.max(0, targetCents - revenueCents) : null,
  };
}

/** Painel do vendedor: progresso da meta do mês e histórico dos últimos meses. */
export class GetSellerPerformanceUseCase {
  constructor(
    private readonly queries: ReportQueries,
    private readonly timezone: string,
  ) {}

  async execute(userId: string): Promise<SellerPerformance> {
    const today = todayIn(this.timezone); // YYYY-MM-DD no fuso da loja
    const months = await this.queries.sellerMonthly(userId, `${today.slice(0, 7)}-01`, MONTHS);
    if (!months) throw new NotFoundError('Funcionário vinculado ao seu login');

    const [year, month, day] = today.split('-').map(Number) as [number, number, number];
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const daysLeft = daysInMonth - day + 1;

    const current = withProgress(months.at(-1)!);
    const history = months.slice(0, -1).map(withProgress);
    const closedWithGoal = history.filter((m) => m.targetCents !== null);

    return {
      current: {
        ...current,
        daysLeft,
        dailyNeededCents: current.remainingCents ? Math.ceil(current.remainingCents / daysLeft) : null,
        projectedRevenueCents: Math.round((current.revenueCents / day) * daysInMonth),
      },
      history,
      goalsHit: {
        hit: closedWithGoal.filter((m) => (m.progress ?? 0) >= 1).length,
        withGoal: closedWithGoal.length,
      },
    };
  }
}
