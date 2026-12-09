import { Component, computed, inject, input, output, signal } from '@angular/core';
import { getErrorMessage } from '@core/api/api-error';
import { ProductImage } from '@shared/components/product-image/product-image';
import type { Product } from '../product.models';
import { productImageUrl, ProductsService } from '../products.service';

const MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * Foto do produto (tela do admin). Salva na hora, separada do formulário do produto.
 * Sem foto, a loja mostra a ilustração da categoria — a mesma que aparece aqui de prévia.
 */
@Component({
  selector: 'app-product-image-uploader',
  imports: [ProductImage],
  templateUrl: './product-image-uploader.html',
  styleUrl: './product-image-uploader.css',
})
export class ProductImageUploader {
  private readonly products = inject(ProductsService);

  readonly product = input.required<Product>();
  /** Emite o produto com a nova versão de imagem. */
  readonly changed = output<Product>();

  protected readonly imageUrl = computed(() => productImageUrl(this.product()));
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async onFileSelected(event: Event): Promise<void> {
    const inputElement = event.target as HTMLInputElement;
    const file = inputElement.files?.[0];
    inputElement.value = '';
    if (!file) return;

    // Checagem rápida no navegador; a API confere de novo, inclusive o conteúdo do arquivo.
    if (!ACCEPTED_TYPES.includes(file.type)) {
      this.error.set('Escolha uma imagem PNG, JPEG ou WEBP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      this.error.set('A imagem deve ter no máximo 2 MB.');
      return;
    }
    await this.run(() => this.products.uploadImage(this.product().id, file));
  }

  protected async remove(): Promise<void> {
    await this.run(() => this.products.removeImage(this.product().id));
  }

  private async run(action: () => Promise<Product>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.changed.emit(await action());
    } catch (error) {
      this.error.set(getErrorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
