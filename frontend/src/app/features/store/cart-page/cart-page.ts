import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { CartService } from '../cart.service';
import { StoreService } from '../store.service';

/**
 * Carrinho e checkout. Ao finalizar, a API recalcula preços e confere o estoque com lock de
 * linha: se faltar UM item, nada é cobrado e o carrinho continua aqui para ajuste.
 */
@Component({
  selector: 'app-cart-page',
  imports: [RouterLink, CentsPipe],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.css',
})
export class CartPage {
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);
  protected readonly cart = inject(CartService);

  protected readonly placing = signal(false);
  protected readonly error = signal<string | null>(null);

  protected changeQuantity(productId: string, value: string): void {
    this.cart.setQuantity(productId, Number(value));
  }

  protected async checkout(): Promise<void> {
    this.placing.set(true);
    this.error.set(null);
    try {
      const order = await this.store.placeOrder({
        items: this.cart.lines().map(({ productId, quantity }) => ({ productId, quantity })),
      });
      this.cart.clear();
      await this.router.navigate(['/store/orders', order.id], { queryParams: { placed: true } });
    } catch (error) {
      this.error.set(getErrorMessage(error));
    } finally {
      this.placing.set(false);
    }
  }
}
