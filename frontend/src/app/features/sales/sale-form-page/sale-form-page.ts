import { Component, computed, inject, signal } from '@angular/core';
import {
  applyEach,
  form,
  FormField,
  FormRoot,
  maxLength,
  min,
  required,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { CustomerPicker } from '@features/customers/customer-picker/customer-picker';
import type { CustomerRef } from '@features/customers/customer.models';
import { EmployeesService } from '@features/employees/employees.service';
import type { Product } from '@features/inventory/product.models';
import { ProductsService } from '@features/inventory/products.service';
import { SalesService } from '../sales.service';

interface SaleItemModel {
  productId: string;
  quantity: number;
}

interface SaleFormModel {
  employeeId: string;
  customerName: string;
  items: SaleItemModel[];
}

const newItem = (): SaleItemModel => ({ productId: '', quantity: 1 });

@Component({
  selector: 'app-sale-form-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink, CentsPipe, CustomerPicker],
  templateUrl: './sale-form-page.html',
  styleUrl: './sale-form-page.css',
})
export class SaleFormPage {
  private readonly sales = inject(SalesService);
  private readonly router = inject(Router);
  private readonly employees = inject(EmployeesService);
  private readonly auth = inject(AuthService);

  /**
   * Vendedor = funcionário: o vendedor logado vende sempre em seu próprio nome (a API descobre
   * pelo login). Só o admin escolhe o vendedor, ao lançar uma venda por alguém.
   */
  protected readonly isSeller = computed(() => this.auth.user()?.role === 'SELLER');
  protected readonly me = this.employees.meResource(() => this.isSeller());
  protected readonly meError = computed(() => {
    const error = this.me.error();
    return error ? getErrorMessage(error, 'Seu login não está ligado a um funcionário.') : null;
  });

  protected readonly catalog = inject(ProductsService).listResource(() => ({
    search: '',
    category: '',
    lowStock: false,
    includeInactive: false,
    page: 1,
    pageSize: 100,
  }));
  protected readonly sellers = this.employees.activeSellersResource(() => !this.isSeller());

  protected readonly products = computed<Product[]>(() =>
    this.catalog.hasValue() ? this.catalog.value().items : [],
  );
  private readonly productById = computed(() => new Map(this.products().map((p) => [p.id, p])));

  protected readonly model = signal<SaleFormModel>({ employeeId: '', customerName: '', items: [newItem()] });

  /** Conta do cliente (escolhida ou criada no CustomerPicker). Sem conta, vale o nome livre. */
  protected readonly customer = signal<CustomerRef | null>(null);

  protected readonly saleForm = form(
    this.model,
    (path) => {
      validate(path.employeeId, ({ value }) =>
        !this.isSeller() && !value() ? { kind: 'required', message: 'Selecione o vendedor responsável.' } : undefined,
      );
      maxLength(path.customerName, 120, { message: 'Máximo de 120 caracteres.' });

      validate(path.items, ({ value }) =>
        value().length === 0 ? { kind: 'noItems', message: 'Adicione ao menos um item.' } : undefined,
      );

      // applyEach: o mesmo schema de validação vale para CADA item do array, inclusive os adicionados depois.
      applyEach(path.items, (item) => {
        required(item.productId, { message: 'Selecione o produto.' });
        required(item.quantity, { message: 'Informe a quantidade.' });
        min(item.quantity, 1, { message: 'Mínimo 1.' });

        validate(item.productId, ({ value, valueOf }) => {
          const productId = value();
          const repeated = valueOf(path.items).filter((other) => other.productId === productId).length > 1;
          return productId && repeated
            ? { kind: 'duplicate', message: 'Produto repetido — ajuste a quantidade na linha existente.' }
            : undefined;
        });

        // Checagem otimista no front; a palavra final é do backend (com lock de linha no banco).
        validate(item.quantity, ({ value, valueOf }) => {
          const product = this.productById().get(valueOf(item.productId));
          return product && value() > product.stockQuantity
            ? { kind: 'exceedsStock', message: `Disponível: ${product.stockQuantity} un.` }
            : undefined;
        });
      });
    },
    {
      submission: {
        action: async (field) => {
          const value = field().value();
          const customer = this.customer();
          try {
            const sale = await this.sales.create({
              employeeId: this.isSeller() ? null : value.employeeId,
              customerId: customer?.id ?? null,
              customerName: customer ? null : value.customerName.trim() || null,
              items: value.items.map(({ productId, quantity }) => ({ productId, quantity })),
            });
            await this.router.navigate(['/sales', sale.id], { queryParams: { created: true } });
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );

  /** Prévia calculada no front só para exibição — o total oficial é calculado pela API. */
  protected readonly totalCents = computed(() =>
    this.model().items.reduce((sum, item) => sum + this.subtotalCents(item), 0),
  );

  protected readonly commissionPreviewCents = computed(() => {
    const seller = this.isSeller()
      ? (this.me.hasValue() ? this.me.value() : undefined)
      : (this.sellers.hasValue() ? this.sellers.value().items : []).find((s) => s.id === this.model().employeeId);
    return seller ? Math.round((this.totalCents() * seller.commissionRate) / 100) : 0;
  });

  protected subtotalCents(item: SaleItemModel): number {
    const product = this.productById().get(item.productId);
    return product ? product.priceCents * (item.quantity || 0) : 0;
  }

  protected addItem(): void {
    this.model.update((model) => ({ ...model, items: [...model.items, newItem()] }));
  }

  protected removeItem(index: number): void {
    this.model.update((model) => ({ ...model, items: model.items.filter((_, i) => i !== index) }));
  }
}
