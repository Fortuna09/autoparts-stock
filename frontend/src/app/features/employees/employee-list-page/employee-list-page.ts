import { DatePipe, PercentPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { debounce, form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { Pagination } from '@shared/components/pagination/pagination';
import { Avatar } from '@shared/components/avatar/avatar';
import type { EmployeeFilters } from '../employee.models';
import { avatarUrl, EmployeesService } from '../employees.service';

type FilterModel = Pick<EmployeeFilters, 'search' | 'includeInactive'>;

@Component({
  selector: 'app-employee-list-page',
  imports: [FormField, RouterLink, Pagination, DatePipe, PercentPipe, Avatar],
  templateUrl: './employee-list-page.html',
  styleUrl: './employee-list-page.css',
})
export class EmployeeListPage {
  private readonly employees = inject(EmployeesService);
  protected readonly avatarUrl = avatarUrl;

  protected readonly filters = signal<FilterModel>({ search: '', includeInactive: false });
  protected readonly filtersForm = form(this.filters, (path) => debounce(path.search, 350));
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });

  protected readonly employeesResource = this.employees.listResource(() => ({
    ...this.filters(),
    page: this.page(),
    pageSize: 15,
  }));

  protected readonly errorMessage = computed(() => {
    const error = this.employeesResource.error();
    return error ? getErrorMessage(error) : null;
  });
}
