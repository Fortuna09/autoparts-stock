import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';

/** Um pouco mais que a animação do CSS: vale quando ela não roda (ex.: aba em segundo plano). */
const LAUNCH_LIMIT_MS = 2000;

/**
 * Botão que conclui uma etapa da compra. `launch()` mostra a confirmação, que vira um carrinho e
 * sai acelerando; a promessa termina quando ele some, na hora de trocar de tela.
 * Chame só depois da resposta da API: antes disso a compra ainda pode ser recusada.
 */
@Component({
  selector: 'app-checkout-button',
  templateUrl: './checkout-button.html',
  styleUrl: './checkout-button.css',
})
export class CheckoutButton {
  private readonly destroyRef = inject(DestroyRef);

  readonly label = input.required<string>();
  readonly busyLabel = input.required<string>();
  readonly busy = input(false);
  readonly disabled = input(false);
  readonly pressed = output<void>();

  protected readonly launching = signal(false);
  private finish: () => void = () => undefined;

  constructor() {
    this.destroyRef.onDestroy(() => this.finish());
  }

  launch(): Promise<void> {
    if (this.destroyRef.destroyed) return Promise.resolve(); // a pessoa já saiu da tela
    this.launching.set(true);
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, LAUNCH_LIMIT_MS);
      this.finish = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }

  /** As rodas e as linhas também têm animação, e o fim delas chega aqui: só vale o do carrinho. */
  protected onAnimationEnd(event: Event): void {
    if (event.target === event.currentTarget) this.finish();
  }
}
