import { PercentPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { monthLabel, type CurrentMonth } from '../seller-profile.models';

/** Meta do mês corrente: barra de progresso, quanto falta e o ritmo necessário. */
@Component({
  selector: 'app-goal-progress',
  imports: [CentsPipe, PercentPipe],
  templateUrl: './goal-progress.html',
  styleUrl: './goal-progress.css',
})
export class GoalProgress {
  readonly month = input.required<CurrentMonth>();

  protected readonly title = computed(() => monthLabel(this.month().month, 'long'));
  /** Largura da barra limitada a 100% (o número em si pode passar de 100%). */
  protected readonly barWidth = computed(() => Math.min(1, this.month().progress ?? 0) * 100);
  protected readonly hit = computed(() => (this.month().progress ?? 0) >= 1);
  /** No ritmo atual, a projeção do fim do mês alcança a meta? */
  protected readonly onTrack = computed(() => {
    const { targetCents, projectedRevenueCents } = this.month();
    return targetCents !== null && projectedRevenueCents >= targetCents;
  });
}
