import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, minLength, required } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { SALE_CHANNEL_LABELS, SALE_STATUS_LABELS } from '../sale.models';
import { SalesService } from '../sales.service';

@Component({
  selector: 'app-sale-detail-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink, CentsPipe, DatePipe],
  templateUrl: './sale-detail-page.html',
})
export class SaleDetailPage {
  private readonly sales = inject(SalesService);
  protected readonly auth = inject(AuthService);

  readonly id = input.required<string>();
  /** Query param ?created=true vindo da tela de nova venda. */
  readonly created = input<string>();

  protected readonly statusLabels = SALE_STATUS_LABELS;
  protected readonly channelLabels = SALE_CHANNEL_LABELS;
  protected readonly saleResource = this.sales.saleResource(() => this.id());
  protected readonly sale = computed(() => (this.saleResource.hasValue() ? this.saleResource.value() : null));
  protected readonly loadError = computed(() => {
    const error = this.saleResource.error();
    return error ? getErrorMessage(error, 'Venda não encontrada.') : null;
  });

  protected readonly showCancelForm = signal(false);
  protected readonly cancelModel = signal({ reason: '' });
  protected readonly cancelForm = form(
    this.cancelModel,
    (path) => {
      required(path.reason, { message: 'Informe o motivo do cancelamento.' });
      minLength(path.reason, 3, { message: 'Mínimo de 3 caracteres.' });
      maxLength(path.reason, 255, { message: 'Máximo de 255 caracteres.' });
    },
    {
      submission: {
        action: async (field) => {
          try {
            const updated = await this.sales.cancel(this.id(), field().value().reason);
            this.saleResource.set(updated);
            this.showCancelForm.set(false);
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );
}
