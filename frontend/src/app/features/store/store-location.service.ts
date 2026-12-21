import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

export const HOME_PATH = '/store';
export const CATALOG_PATH = '/store/products';
/** `/store/products#carro` abre o seletor de carro. */
export const CAR_PICKER_FRAGMENT = 'carro';

/**
 * Onde o cliente está na loja, em signals. Os filtros da vitrine vivem na URL
 * (`/store/products?busca=disco&categoria=Freios&carro=gol`): o cabeçalho, que fica FORA da
 * página de produtos, lê e altera os mesmos filtros, e qualquer resultado vira link compartilhável.
 */
@Injectable({ providedIn: 'root' })
export class StoreLocation {
  private readonly router = inject(Router);

  readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  private readonly path = computed(() => this.url().split(/[?#]/)[0]);
  private readonly tree = computed(() => this.router.parseUrl(this.url()));
  private readonly params = computed(() => this.tree().queryParamMap);

  readonly isHome = computed(() => this.path() === HOME_PATH);
  readonly isCatalog = computed(() => this.path() === CATALOG_PATH);
  readonly search = computed(() => (this.params().get('busca') ?? '').trim());
  readonly category = computed(() => this.params().get('categoria') ?? '');
  readonly fragment = computed(() => this.tree().fragment);
}
