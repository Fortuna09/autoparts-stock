import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { ORDER_CHANNEL_LABELS, ORDER_STATUS_LABELS } from '../store.models';
import { StoreService } from '../store.service';

/** Últimos pedidos do cliente, com atalho para "Meus pedidos". */
@Component({
  selector: 'app-recent-orders',
  imports: [RouterLink, DatePipe, CentsPipe],
  templateUrl: './recent-orders.html',
  styleUrl: './recent-orders.css',
})
export class RecentOrders {
  protected readonly statusLabels = ORDER_STATUS_LABELS;
  protected readonly channelLabels = ORDER_CHANNEL_LABELS;
  protected readonly orders = inject(StoreService).ordersResource(() => ({ page: 1, pageSize: 4 }));
}
