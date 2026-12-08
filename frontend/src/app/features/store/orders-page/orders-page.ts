import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { Pagination } from '@shared/components/pagination/pagination';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { ORDER_CHANNEL_LABELS, ORDER_STATUS_LABELS } from '../store.models';
import { StoreService } from '../store.service';

/** "Meus pedidos": compras online e as feitas no balcão vinculadas à conta do cliente. */
@Component({
  selector: 'app-orders-page',
  imports: [RouterLink, DatePipe, CentsPipe, Pagination],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.css',
})
export class OrdersPage {
  private readonly store = inject(StoreService);

  protected readonly statusLabels = ORDER_STATUS_LABELS;
  protected readonly channelLabels = ORDER_CHANNEL_LABELS;
  protected readonly page = signal(1);
  protected readonly orders = this.store.ordersResource(() => ({ page: this.page(), pageSize: 10 }));

  protected readonly errorMessage = computed(() => {
    const error = this.orders.error();
    return error ? getErrorMessage(error) : null;
  });
}
