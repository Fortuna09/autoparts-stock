import { Component, computed, effect, inject, input, linkedSignal, untracked } from '@angular/core';
import { type Params, Router, RouterLink } from '@angular/router';
import type { Page } from '@core/api/api.models';
import { getErrorMessage } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import { Pagination } from '@shared/components/pagination/pagination';
import { AddToCart } from '../add-to-cart.service';
import { CartService } from '../cart.service';
import { CatalogFacets } from '../catalog-facets.service';
import { Garage } from '../garage.service';
import { ProductCard } from '../product-card/product-card';
import { CAR_PICKER_FRAGMENT, StoreLocation } from '../store-location.service';
import { GENERIC_VEHICLE, type CatalogProduct } from '../store.models';
import { StoreService } from '../store.service';
import { VehiclePicker } from '../vehicle-picker/vehicle-picker';

const PAGE_SIZE = 12;

/**
 * Todos os produtos (público), filtrados pela URL: `?busca=`, `?categoria=` e `?carro=`. Quem
 * escreve a busca é o campo do cabeçalho; categoria e carro são escolhidos aqui. O visitante
 * navega à vontade; ao tentar comprar, vê o popup de entrar/criar conta.
 */
@Component({
  selector: 'app-catalog-page',
  imports: [RouterLink, Pagination, ProductCard, VehiclePicker],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.css',
})
export class CatalogPage {
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly garage = inject(Garage);
  private readonly location = inject(StoreLocation);
  protected readonly facets = inject(CatalogFacets);
  protected readonly cart = inject(CartService);
  protected readonly shopping = inject(AddToCart);

  // Query params chegam como inputs graças ao withComponentInputBinding().
  readonly busca = input<string>();
  readonly categoria = input<string>();
  /** Slug do carro ("gol") ou "generic" (peças universais). */
  readonly carro = input<string>();
  /** Produto que o visitante escolheu antes de entrar (volta do login). */
  readonly comprar = input<string>();

  protected readonly filters = computed(() => ({
    search: (this.busca() ?? '').trim(),
    category: this.categoria() ?? '',
    vehicle: (this.carro() ?? '').trim().toLowerCase(),
  }));
  protected readonly hasFilters = computed(() => Object.values(this.filters()).some((value) => value !== ''));

  /** Volta para a página 1 quando qualquer filtro muda. */
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });

  protected readonly catalog = this.store.catalogResource(() => ({
    ...this.filters(),
    page: this.page(),
    pageSize: PAGE_SIZE,
  }));
  /** Enquanto o filtro novo carrega, mantém o resultado anterior: a grade não pisca. */
  protected readonly result = linkedSignal<Page<CatalogProduct> | null, Page<CatalogProduct> | null>({
    source: () => (this.catalog.hasValue() ? this.catalog.value() : null),
    computation: (result, previous) => result ?? previous?.value ?? null,
  });
  protected readonly errorMessage = computed(() => {
    const error = this.catalog.error();
    return error ? getErrorMessage(error) : null;
  });

  /** O seletor de carro abre pelo link "Buscar por veículo" (#carro) e fica aberto com um carro escolhido. */
  protected readonly pickerOpen = computed(
    () => this.location.fragment() === CAR_PICKER_FRAGMENT || this.filters().vehicle !== '',
  );
  protected readonly pickerFragment = CAR_PICKER_FRAGMENT;

  /** Título da página: o que está sendo mostrado agora. */
  protected readonly title = computed(() => {
    const { search, category, vehicle } = this.filters();
    if (search) return `Resultados para “${search}”`;
    if (vehicle === GENERIC_VEHICLE) return category ? `${category} · universais` : 'Peças universais';
    const carName = this.facets.vehicleName(vehicle);
    if (category && carName) return `${category} para ${carName}`;
    if (category) return category;
    return carName ? `Peças para ${carName}` : 'Todos os produtos';
  });

  constructor() {
    effect(() => {
      const productId = this.comprar();
      if (productId && this.auth.isCustomer()) untracked(() => void this.addAfterLogin(productId));
    });
  }

  protected selectVehicle(slug: string): void {
    this.garage.remember(slug === GENERIC_VEHICLE ? '' : slug);
    void this.updateUrl({ carro: slug || null });
  }

  protected selectCategory(category: string): void {
    void this.updateUrl({ categoria: category || null });
  }

  protected clearFilters(): void {
    void this.updateUrl({ busca: null, categoria: null, carro: null });
  }

  /** Troca só os filtros informados, sem mexer na rolagem nem fechar o seletor de carro. */
  private updateUrl(queryParams: Params): Promise<boolean> {
    return this.router.navigate([], {
      queryParams,
      queryParamsHandling: 'merge',
      preserveFragment: true,
      scroll: 'manual',
    });
  }

  /** Busca o produto de novo (preço e estoque atuais), põe no carrinho e limpa o `?comprar`. */
  private async addAfterLogin(productId: string): Promise<void> {
    try {
      const product = await this.store.getProduct(productId);
      if (product.available && this.cart.quantityOf(product.id) === 0) this.shopping.add(product);
    } catch {
      // Produto saiu da vitrine nesse meio-tempo: só segue sem adicionar.
    }
    await this.router.navigate([], { queryParams: { comprar: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
