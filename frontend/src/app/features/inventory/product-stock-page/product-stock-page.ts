import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, min, minLength, required, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { Pagination } from '@shared/components/pagination/pagination';
import { STOCK_MOVEMENT_LABELS, type StockMovementPayload } from '../product.models';
import { ProductsService } from '../products.service';

const INITIAL_MOVEMENT: StockMovementPayload = { type: 'IN', quantity: 1, reason: '' };

@Component({
  selector: 'app-product-stock-page',
  imports: [FormField, FormRoot, FieldErrors, Pagination, RouterLink, DatePipe],
  templateUrl: './product-stock-page.html',
})
export class ProductStockPage {
  private readonly products = inject(ProductsService);

  readonly id = input.required<string>();

  protected readonly labels = STOCK_MOVEMENT_LABELS;
  protected readonly page = signal(1);
  protected readonly successMessage = signal<string | null>(null);

  protected readonly productResource = this.products.productResource(() => this.id());
  protected readonly movements = this.products.movementsResource(
    () => this.id(),
    () => ({ page: this.page(), pageSize: 10 }),
  );

  protected readonly product = computed(() =>
    this.productResource.hasValue() ? this.productResource.value() : null,
  );
  protected readonly loadError = computed(() => {
    const error = this.productResource.error();
    return error ? getErrorMessage(error, 'Produto não encontrado.') : null;
  });

  protected readonly movementModel = signal<StockMovementPayload>({ ...INITIAL_MOVEMENT });

  protected readonly movementForm = form(
    this.movementModel,
    (path) => {
      required(path.quantity, { message: 'Informe a quantidade.' });
      min(path.quantity, 1, { message: 'A quantidade deve ser maior que zero.' });

      // Validação que depende de dado EXTERNO ao formulário (o saldo atual do produto).
      // Como `product()` é um signal, a regra é reavaliada sozinha quando o saldo muda.
      validate(path.quantity, ({ value, valueOf }) => {
        const product = this.product();
        if (valueOf(path.type) === 'OUT' && product && value() > product.stockQuantity) {
          return { kind: 'exceedsStock', message: `Saída maior que o estoque atual (${product.stockQuantity}).` };
        }
        return undefined;
      });

      required(path.reason, { message: 'Informe o motivo (ex.: NF 1234, avaria, inventário).' });
      minLength(path.reason, 3, { message: 'Mínimo de 3 caracteres.' });
    },
    {
      submission: {
        action: async (field) => {
          this.successMessage.set(null);
          try {
            const result = await this.products.registerMovement(this.id(), field().value());
            // httpResource é gravável: atualizamos o produto localmente sem nova requisição.
            this.productResource.set(result.product);
            this.movements.reload();
            this.successMessage.set(`Movimentação registrada. Novo saldo: ${result.product.stockQuantity} un.`);
            field().reset({ ...INITIAL_MOVEMENT });
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );
}
