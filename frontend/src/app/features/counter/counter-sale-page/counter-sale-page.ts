import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { toServerError } from '@core/api/api-error';
import { CustomerPicker } from '@features/customers/customer-picker/customer-picker';
import type { CustomerRef } from '@features/customers/customer.models';
import { productImageUrl } from '@features/inventory/products.service';
import { SalesService } from '@features/sales/sales.service';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { ProductImage } from '@shared/components/product-image/product-image';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { SaleDraft } from '../sale-draft.service';

/**
 * Nova venda do vendedor (página inicial dele): os itens vêm da busca em "Produtos" (SaleDraft),
 * aqui só se ajusta a quantidade, escolhe o cliente (opcional) e confirma. A tela não mostra
 * comissão nem dados do vendedor — o cliente costuma estar olhando o balcão.
 */
@Component({
  selector: 'app-counter-sale-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink, CentsPipe, CustomerPicker, ProductImage],
  templateUrl: './counter-sale-page.html',
  styleUrl: './counter-sale-page.css',
})
export class CounterSalePage {
  private readonly sales = inject(SalesService);
  private readonly router = inject(Router);
  protected readonly draft = inject(SaleDraft);
  protected readonly imageUrl = productImageUrl;

  /** Conta do cliente (escolhida ou criada no CustomerPicker). Sem conta, vale o nome livre. */
  protected readonly customer = signal<CustomerRef | null>(null);

  protected readonly model = signal({ customerName: '' });
  protected readonly saleForm = form(
    this.model,
    (path) => {
      maxLength(path.customerName, 120, { message: 'Máximo de 120 caracteres.' });
    },
    {
      submission: {
        action: async (field) => {
          if (this.draft.isEmpty()) {
            return { kind: 'noItems', message: 'Adicione ao menos um produto à venda.' };
          }
          const customer = this.customer();
          try {
            // employeeId nulo: a API descobre o vendedor pelo login.
            const sale = await this.sales.create({
              employeeId: null,
              customerId: customer?.id ?? null,
              customerName: customer ? null : field().value().customerName.trim() || null,
              items: this.draft.lines().map(({ product, quantity }) => ({ productId: product.id, quantity })),
            });
            this.draft.clear();
            await this.router.navigate(['/sales', sale.id], { queryParams: { created: true } });
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );

  /** Quantidade digitada: o rascunho corrige (1 até o estoque) e o campo mostra o valor final. */
  protected onQuantityChange(event: Event, productId: string): void {
    const input = event.target as HTMLInputElement;
    this.draft.setQuantity(productId, input.valueAsNumber);
    input.value = String(this.draft.quantityOf(productId));
  }
}
