import { Component, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AddToCart } from '../add-to-cart.service';

const VISIBLE_MS = 5000;

/** Aviso "foi para o carrinho", no canto da tela. Some sozinho ou ao abrir o carrinho. */
@Component({
  selector: 'app-cart-toast',
  imports: [RouterLink],
  templateUrl: './cart-toast.html',
  styleUrl: './cart-toast.css',
})
export class CartToast {
  protected readonly shopping = inject(AddToCart);

  constructor() {
    effect((onCleanup) => {
      if (!this.shopping.notice()) return;
      const timer = setTimeout(() => this.shopping.dismissNotice(), VISIBLE_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }
}
