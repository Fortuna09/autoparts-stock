import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import type { DailySales } from '../report.models';

/** Gráfico de barras simples em HTML/CSS — sem biblioteca externa. */
@Component({
  selector: 'app-daily-sales-chart',
  imports: [CentsPipe, DatePipe],
  templateUrl: './daily-sales-chart.html',
  styleUrl: './daily-sales-chart.css',
})
export class DailySalesChart {
  readonly data = input.required<DailySales[]>();

  protected readonly maxRevenue = computed(() => Math.max(0, ...this.data().map((d) => d.revenueCents)));

  protected readonly bars = computed(() => {
    const max = this.maxRevenue() || 1;
    return this.data().map((day) => ({ ...day, height: (day.revenueCents / max) * 100 }));
  });
}
