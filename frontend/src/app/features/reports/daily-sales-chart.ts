import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { CentsPipe } from '../../shared/cents.pipe';
import type { DailySales } from './report.models';

/** Gráfico de barras simples em HTML/CSS — sem biblioteca externa. */
@Component({
  selector: 'app-daily-sales-chart',
  imports: [CentsPipe, DatePipe],
  template: `
    @if (bars().length === 0) {
      <p class="empty-state">Sem dados no período.</p>
    } @else {
      <div class="chart" role="img" aria-label="Faturamento diário">
        @for (bar of bars(); track bar.date) {
          <div class="bar-slot" [title]="(bar.date | date: 'dd/MM' : 'UTC') + ' — ' + (bar.revenueCents | cents) + ' (' + bar.salesCount + ' vendas)'">
            <div class="bar" [style.height.%]="bar.height"></div>
          </div>
        }
      </div>
      <div class="axis muted">
        <span>{{ bars()[0]?.date | date: 'dd/MM' : 'UTC' }}</span>
        <span>Pico: {{ maxRevenue() | cents }}</span>
        <span>{{ bars()[bars().length - 1]?.date | date: 'dd/MM' : 'UTC' }}</span>
      </div>
    }
  `,
  styles: `
    .chart {
      display: flex;
      align-items: flex-end;
      gap: 3px;
      height: 180px;
      padding: 0.5rem 0;
      border-bottom: 1px solid var(--color-border);
    }
    .bar-slot {
      flex: 1;
      height: 100%;
      display: flex;
      align-items: flex-end;
    }
    .bar {
      width: 100%;
      min-height: 2px;
      border-radius: 4px 4px 0 0;
      background: linear-gradient(180deg, #fb923c, var(--color-primary));
    }
    .bar-slot:hover .bar {
      background: var(--color-primary-hover);
    }
    .axis {
      display: flex;
      justify-content: space-between;
      font-size: 0.8rem;
      margin-top: 0.4rem;
    }
  `,
})
export class DailySalesChart {
  readonly data = input.required<DailySales[]>();

  protected readonly maxRevenue = computed(() => Math.max(0, ...this.data().map((d) => d.revenueCents)));

  protected readonly bars = computed(() => {
    const max = this.maxRevenue() || 1;
    return this.data().map((day) => ({ ...day, height: (day.revenueCents / max) * 100 }));
  });
}
