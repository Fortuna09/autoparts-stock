import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  hidden,
  maxLength,
  min,
  minLength,
  pattern,
  readonly,
  required,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { centsToReais, reaisToCents } from '@shared/utils/money';
import type { CreateProductPayload, Product, UpdateProductPayload } from '../product.models';
import { ProductImageUploader } from '../product-image-uploader/product-image-uploader';
import { ProductsService } from '../products.service';

/** Modelo do formulário: preços em REAIS (o que o usuário digita); a API recebe centavos. */
interface ProductFormModel {
  sku: string;
  name: string;
  description: string;
  category: string;
  brand: string;
  price: number | null;
  cost: number | null;
  minStock: number;
  initialStock: number;
  active: boolean;
  /** Modelos de carro em que serve; vazio = genérica. */
  vehicleSlugs: string[];
}

const EMPTY_PRODUCT: ProductFormModel = {
  sku: '',
  name: '',
  description: '',
  category: '',
  brand: '',
  price: null,
  cost: null,
  minStock: 0,
  initialStock: 0,
  active: true,
  vehicleSlugs: [],
};

function toFormModel(product: Product): ProductFormModel {
  return {
    sku: product.sku,
    name: product.name,
    description: product.description ?? '',
    category: product.category,
    brand: product.brand ?? '',
    price: centsToReais(product.priceCents),
    cost: centsToReais(product.costCents ?? 0),
    minStock: product.minStock,
    initialStock: 0,
    active: product.active,
    vehicleSlugs: [...product.vehicleSlugs],
  };
}

function toUpdatePayload(model: ProductFormModel): UpdateProductPayload {
  return {
    name: model.name.trim(),
    description: model.description.trim() || null,
    category: model.category.trim(),
    brand: model.brand.trim() || null,
    priceCents: reaisToCents(model.price ?? 0),
    costCents: reaisToCents(model.cost ?? 0),
    minStock: model.minStock,
    active: model.active,
    vehicleSlugs: model.vehicleSlugs,
  };
}

function toCreatePayload(model: ProductFormModel): CreateProductPayload {
  const { active: _active, ...update } = toUpdatePayload(model);
  return {
    ...(update as Omit<CreateProductPayload, 'sku' | 'initialStock'>),
    sku: model.sku.trim().toUpperCase(),
    initialStock: model.initialStock,
  };
}

@Component({
  selector: 'app-product-form-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink, ProductImageUploader],
  templateUrl: './product-form-page.html',
  styleUrl: './product-form-page.css',
})
export class ProductFormPage {
  private readonly products = inject(ProductsService);
  private readonly router = inject(Router);

  /** Parâmetro :id da rota (ausente na criação). */
  readonly id = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);

  protected readonly productResource = this.products.productResource(() => this.id());
  protected readonly categories = this.products.categoriesResource();
  protected readonly vehicles = this.products.vehiclesResource();

  /**
   * Produto exibido no bloco da foto. Fica num signal à parte: trocar a foto NÃO reinicia o
   * formulário (o `model` abaixo é ligado ao productResource e perderia edições não salvas).
   */
  protected readonly imageProduct = linkedSignal(() =>
    this.productResource.hasValue() ? this.productResource.value() : null,
  );
  protected readonly loadError = computed(() => {
    const error = this.productResource.error();
    return error ? getErrorMessage(error, 'Produto não encontrado.') : null;
  });

  /**
   * linkedSignal: começa vazio e é "reiniciado" com os dados do produto assim que ele carrega.
   * Continua gravável, então o formulário pode editar livremente o modelo.
   */
  protected readonly model = linkedSignal<ProductFormModel>(() =>
    this.productResource.hasValue() ? toFormModel(this.productResource.value()) : { ...EMPTY_PRODUCT },
  );

  protected readonly productForm = form(
    this.model,
    (path) => {
      required(path.sku, { message: 'Informe o SKU.' });
      pattern(path.sku, /^[A-Za-z0-9][A-Za-z0-9-]{2,39}$/, {
        message: 'De 3 a 40 caracteres: letras, números e hífen.',
      });
      // O SKU identifica o produto: depois de criado, vira somente leitura.
      readonly(path.sku, () => this.isEdit());

      required(path.name, { message: 'Informe o nome do produto.' });
      minLength(path.name, 2, { message: 'Mínimo de 2 caracteres.' });
      maxLength(path.name, 160, { message: 'Máximo de 160 caracteres.' });
      required(path.category, { message: 'Informe a categoria.' });
      maxLength(path.description, 2000, { message: 'Máximo de 2000 caracteres.' });

      required(path.price, { message: 'Informe o preço de venda.' });
      min(path.price, 0.01, { message: 'O preço deve ser maior que zero.' });
      required(path.cost, { message: 'Informe o custo.' });
      min(path.cost, 0, { message: 'O custo não pode ser negativo.' });

      min(path.minStock, 0, { message: 'Não pode ser negativo.' });
      min(path.initialStock, 0, { message: 'Não pode ser negativo.' });

      // Campos escondidos não são validados nem exibidos.
      hidden(path.initialStock, () => this.isEdit());
      hidden(path.active, () => !this.isEdit());
    },
    {
      submission: {
        action: async (field) => {
          const value = field().value();
          try {
            const id = this.id();
            if (id) await this.products.update(id, toUpdatePayload(value));
            else await this.products.create(toCreatePayload(value));
            await this.router.navigate(['/products']);
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );

  protected fitsVehicle(slug: string): boolean {
    return this.model().vehicleSlugs.includes(slug);
  }

  /** Marca/desmarca um modelo (a lista de checkboxes não é um campo simples do Signal Forms). */
  protected toggleVehicle(slug: string, checked: boolean): void {
    this.model.update((model) => ({
      ...model,
      vehicleSlugs: checked
        ? [...new Set([...model.vehicleSlugs, slug])]
        : model.vehicleSlugs.filter((current) => current !== slug),
    }));
  }
}
