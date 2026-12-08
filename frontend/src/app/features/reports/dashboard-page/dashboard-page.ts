import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import type { Period } from '@core/api/api.models';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { currentMonth } from '@shared/utils/period';
import { PeriodFilter } from '@shared/components/period-filter/period-filter';
import { DailySalesChart } from '../daily-sales-chart/daily-sales-chart';
import { ReportsService } from '../reports.service';

@Component({
  selector: 'app-dashboard-page',
  imports: [PeriodFilter, DailySalesChart, CentsPipe, DatePipe, RouterLink],
  templateUrl: './dashboard-page.html',
})
export class DashboardPage {
  private readonly reports = inject(ReportsService);

  /** Quando o período muda, o httpResource refaz a requisição automaticamente. */
  protected readonly period = signal<Period>(currentMonth());

  protected readonly salesReport = this.reports.salesReportResource(() => this.period());
  protected readonly stockReport = this.reports.stockReportResource();

  protected readonly sales = computed(() => (this.salesReport.hasValue() ? this.salesReport.value() : null));
  protected readonly stock = computed(() => (this.stockReport.hasValue() ? this.stockReport.value() : null));

  protected readonly errorMessage = computed(() => {
    const error = this.salesReport.error() ?? this.stockReport.error();
    return error ? getErrorMessage(error) : null;
  });
}
