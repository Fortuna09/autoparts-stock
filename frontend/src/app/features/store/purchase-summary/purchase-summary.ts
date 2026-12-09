import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import type { CustomerSummary } from '../store.models';

/** Números das compras do cliente (concluídas, online + balcão). */
@Component({
  selector: 'app-purchase-summary',
  imports: [CentsPipe, DatePipe],
  templateUrl: './purchase-summary.html',
  styleUrl: './purchase-summary.css',
})
export class PurchaseSummary {
  readonly summary = input.required<CustomerSummary>();
}
