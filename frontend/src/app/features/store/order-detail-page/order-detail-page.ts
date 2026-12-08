import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { ORDER_CHANNEL_LABELS, ORDER_STATUS_LABELS } from '../store.models';
import { StoreService } from '../store.service';

@Component({
  selector: 'app-order-detail-page',
  imports: [RouterLink, DatePipe, CentsPipe],
  templateUrl: './order-detail-page.html',
  styleUrl: './order-detail-page.css',
})
export class OrderDetailPage {
  private readonly store = inject(StoreService);

  readonly id = input.required<string>();
  /** Query param ?placed=true vindo do checkout. */
  readonly placed = input<string>();

  protected readonly statusLabels = ORDER_STATUS_LABELS;
  protected readonly channelLabels = ORDER_CHANNEL_LABELS;
  protected readonly orderResource = this.store.orderResource(() => this.id());
  protected readonly order = computed(() => (this.orderResource.hasValue() ? this.orderResource.value() : null));
  protected readonly loadError = computed(() => {
    const error = this.orderResource.error();
    return error ? getErrorMessage(error, 'Pedido não encontrado.') : null;
  });
}
