import { PercentPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { monthLabel, type SellerMonth } from '../seller-profile.models';

/**
 * Histórico dos últimos meses: uma coluna por mês com o faturamento e uma marca na altura
 * da meta. Gráfico em HTML/CSS puro, como o do dashboard — sem biblioteca externa.
 */
@Component({
  selector: 'app-performance-history',
  imports: [CentsPipe, PercentPipe],
  templateUrl: './performance-history.html',
  styleUrl: './performance-history.css',
})
export class PerformanceHistory {
  /** Do mais antigo ao mais recente (inclui o mês corrente no fim). */
  readonly months = input.required<SellerMonth[]>();
  readonly goalsHit = input.required<{ hit: number; withGoal: number }>();

  /** Escala comum: o maior valor entre faturamentos e metas ocupa 100% da altura. */
  private readonly scaleMax = computed(() =>
    Math.max(1, ...this.months().flatMap((m) => [m.revenueCents, m.targetCents ?? 0])),
  );

  protected readonly columns = computed(() => {
    const max = this.scaleMax();
    const lastIndex = this.months().length - 1;
    return this.months().map((month, index) => ({
      ...month,
      label: monthLabel(month.month),
      isCurrent: index === lastIndex,
      hit: month.targetCents !== null && month.revenueCents >= month.targetCents,
      barHeight: (month.revenueCents / max) * 100,
      goalHeight: month.targetCents !== null ? (month.targetCents / max) * 100 : null,
    }));
  });
}
