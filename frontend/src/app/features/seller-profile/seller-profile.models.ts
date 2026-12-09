/** Um mês do desempenho do vendedor (espelha GET /api/reports/me/performance). */
export interface SellerMonth {
  /** YYYY-MM */
  month: string;
  /** null = sem meta definida pelo admin para o mês. */
  targetCents: number | null;
  salesCount: number;
  revenueCents: number;
  commissionCents: number;
  /** Fração da meta vendida (0.5 = 50%); pode passar de 1. null sem meta. */
  progress: number | null;
  remainingCents: number | null;
}

export interface CurrentMonth extends SellerMonth {
  daysLeft: number;
  /** Média por dia necessária para bater a meta; null sem meta ou já batida. */
  dailyNeededCents: number | null;
  /** Faturamento projetado para o fim do mês no ritmo atual. */
  projectedRevenueCents: number;
}

export interface SellerPerformance {
  current: CurrentMonth;
  /** Meses anteriores, do mais antigo ao mais recente. */
  history: SellerMonth[];
  goalsHit: { hit: number; withGoal: number };
}

/** "2026-12" -> "dez/26" (rótulo curto para gráficos e tabelas). */
export function monthLabel(month: string, style: 'short' | 'long' = 'short'): string {
  const [year, monthIndex] = month.split('-').map(Number) as [number, number];
  const date = new Date(Date.UTC(year, monthIndex - 1, 1));
  if (style === 'long') {
    // "dezembro de 2026" -> "Dezembro de 2026" (só a primeira letra, não o "de").
    const text = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const name = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
  return `${name}/${String(year).slice(2)}`;
}
