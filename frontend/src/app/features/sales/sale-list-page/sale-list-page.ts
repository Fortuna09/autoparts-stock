import { DatePipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { Pagination } from '@shared/components/pagination/pagination';
import { EmployeesService } from '@features/employees/employees.service';
import { SALE_CHANNEL_LABELS, SALE_STATUS_LABELS, type SaleFilters } from '../sale.models';
import { SalesService } from '../sales.service';

type FilterModel = Omit<SaleFilters, 'page' | 'pageSize'>;

@Component({
  selector: 'app-sale-list-page',
  imports: [FormField, RouterLink, CentsPipe, DatePipe, Pagination],
  templateUrl: './sale-list-page.html',
})
export class SaleListPage {
  private readonly sales = inject(SalesService);
  protected readonly auth = inject(AuthService);

  protected readonly statusLabels = SALE_STATUS_LABELS;
  protected readonly channelLabels = SALE_CHANNEL_LABELS;
  protected readonly sellers = inject(EmployeesService).activeSellersResource(() => this.auth.isAdmin());

  protected readonly filters = signal<FilterModel>(emptyFilters());
  protected readonly filtersForm = form(this.filters);
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });

  protected readonly salesResource = this.sales.listResource(() => ({
    ...this.filters(),
    page: this.page(),
    pageSize: 20,
  }));

  protected readonly errorMessage = computed(() => {
    const error = this.salesResource.error();
    return error ? getErrorMessage(error) : null;
  });

  protected clearFilters(): void {
    this.filters.set(emptyFilters());
  }
}

function emptyFilters(): FilterModel {
  return { from: '', to: '', employeeId: '', status: '', channel: '' };
}
