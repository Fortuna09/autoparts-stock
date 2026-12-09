import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SALE_CHANNEL_LABELS, SALE_STATUS_LABELS } from '@features/sales/sale.models';
import { SalesService } from '@features/sales/sales.service';
import { CentsPipe } from '@shared/pipes/cents.pipe';

/** Últimas vendas do vendedor (a API já restringe /sales às vendas dele). */
@Component({
  selector: 'app-recent-sales',
  imports: [RouterLink, DatePipe, CentsPipe],
  templateUrl: './recent-sales.html',
  styleUrl: './recent-sales.css',
})
export class RecentSales {
  protected readonly statusLabels = SALE_STATUS_LABELS;
  protected readonly channelLabels = SALE_CHANNEL_LABELS;
  protected readonly sales = inject(SalesService).listResource(() => ({
    from: '',
    to: '',
    employeeId: '',
    status: '',
    channel: '',
    page: 1,
    pageSize: 6,
  }));
}
