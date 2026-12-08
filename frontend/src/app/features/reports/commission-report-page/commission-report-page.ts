import { PercentPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { getErrorMessage } from '@core/api/api-error';
import type { Period } from '@core/api/api.models';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { currentMonth } from '@shared/utils/period';
import { PeriodFilter } from '@shared/components/period-filter/period-filter';
import { ReportsService } from '../reports.service';

@Component({
  selector: 'app-commission-report-page',
  imports: [PeriodFilter, CentsPipe, PercentPipe],
  templateUrl: './commission-report-page.html',
})
export class CommissionReportPage {
  private readonly reports = inject(ReportsService);

  protected readonly period = signal<Period>(currentMonth());
  protected readonly reportResource = this.reports.commissionReportResource(() => this.period());

  protected readonly report = computed(() => (this.reportResource.hasValue() ? this.reportResource.value() : null));
  protected readonly errorMessage = computed(() => {
    const error = this.reportResource.error();
    return error ? getErrorMessage(error) : null;
  });

  /** Maior faturamento individual — base de 100% para as barras de desempenho. */
  protected readonly topRevenue = computed(() =>
    Math.max(1, ...(this.report()?.employees.map((employee) => employee.revenueCents) ?? [0])),
  );
}
