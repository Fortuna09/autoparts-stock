import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { CartService } from '../cart.service';
import { CheckoutButton } from '../checkout-button/checkout-button';
import type { CartLine, CatalogProduct } from '../store.models';
import { StoreService } from '../store.service';

interface CartView {
  lines: CartLine[];
  itemsCount: number;
  totalCents: number;
}

const pickCurrent = ({ priceCents, maxQuantity }: CatalogProduct) => ({ priceCents, maxQuantity });

/**
 * Carrinho e checkout. Ao finalizar, a API recalcula preços e confere o estoque com lock de
 * linha: se faltar UM item, nada é comprado e o carrinho marca o que precisa de ajuste.
 * Repetir o envio é seguro: a chave da tentativa impede que o mesmo carrinho vire dois pedidos.
 */
@Component({
  selector: 'app-cart-page',
  imports: [RouterLink, CentsPipe, CheckoutButton],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.css',
})
export class CartPage {
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);
  protected readonly cart = inject(CartService);

  protected readonly placing = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly checkoutButton = viewChild(CheckoutButton);
  /** O que foi comprado: continua na tela enquanto o botão se anima, com o carrinho já vazio. */
  private readonly bought = signal<CartView | null>(null);
  protected readonly view = computed<CartView>(
    () =>
      this.bought() ?? {
        lines: this.cart.lines(),
        itemsCount: this.cart.itemsCount(),
        totalCents: this.cart.totalCents(),
      },
  );

  protected changeQuantity(productId: string, value: string): void {
    this.cart.setQuantity(productId, Number(value));
  }

  protected async checkout(): Promise<void> {
    this.placing.set(true);
    this.error.set(null);
    try {
      const order = await this.store.placeOrder(
        { items: this.cart.lines().map(({ productId, quantity }) => ({ productId, quantity })) },
        this.cart.checkoutKey(),
      );
      this.bought.set(this.view());
      this.cart.clear();
      await this.checkoutButton()?.launch();
      await this.router.navigate(['/store/orders', order.id], { queryParams: { placed: true } });
    } catch (error) {
      await this.explain(error);
    } finally {
      this.bought.set(null);
      this.placing.set(false);
    }
  }

  private async explain(error: unknown): Promise<void> {
    const status = error instanceof HttpErrorResponse ? error.status : null;
    if (status === 0 || (status !== null && status >= 500)) {
      // A resposta se perdeu: não dá para saber se o pedido foi gravado, mas repetir não duplica.
      this.error.set('Não recebemos a confirmação do pedido. Tente de novo: se ele já foi feito, não será repetido.');
      return;
    }
    if (status === 422) {
      await this.refreshLines();
      if (this.cart.hasShortage()) return; // a tela marca os itens e explica
    }
    this.error.set(getErrorMessage(error));
  }

  /** Outra pessoa pode ter comprado antes: busca de novo preço e disponibilidade de cada item. */
  private async refreshLines(): Promise<void> {
    await Promise.all(
      this.cart.lines().map(async ({ productId }) => {
        try {
          this.cart.refreshLine(productId, pickCurrent(await this.store.getProduct(productId)));
        } catch (error) {
          const removed = error instanceof HttpErrorResponse && error.status === 404;
          if (removed) this.cart.refreshLine(productId, { maxQuantity: 0 });
        }
      }),
    );
  }
}
