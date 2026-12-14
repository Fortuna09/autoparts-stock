import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  type OnInit,
  signal,
  untracked,
} from '@angular/core';
import { debounce, form, FormField } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import { Pagination } from '@shared/components/pagination/pagination';
import { CartService } from '../cart.service';
import { CustomerProfileState } from '../customer-profile.state';
import { LoginPromptState } from '../login-prompt/login-prompt.state';
import { ProductCard } from '../product-card/product-card';
import { StoreHero } from '../store-hero/store-hero';
import { GENERIC_VEHICLE, type CatalogProduct } from '../store.models';
import { StoreService } from '../store.service';
import { VehiclePicker } from '../vehicle-picker/vehicle-picker';

const PAGE_SIZE = 12;
/** Último carro escolhido (só neste navegador): a loja abre já filtrada por ele. */
const GARAGE_KEY = 'autoparts.garage';

/**
 * Vitrine (pública): escolha do carro, busca com debounce, filtro por categoria e grade.
 * O carro vai na URL (`?carro=gol`), então o link "peças para o Gol" pode ser compartilhado.
 * O visitante navega à vontade; ao tentar comprar, vê o popup de entrar/criar conta.
 */
@Component({
  selector: 'app-catalog-page',
  imports: [FormField, RouterLink, Pagination, ProductCard, StoreHero, VehiclePicker],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.css',
})
export class CatalogPage implements OnInit {
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  private readonly profile = inject(CustomerProfileState);

  /** `?comprar=<id>`: produto que o visitante escolheu antes de entrar (volta do login). */
  readonly comprar = input<string>();
  /** `?carro=gol` (ou `generic`): carro escolhido no "escolha seu carro". */
  readonly carro = input<string>();

  /** Saudação do banner: primeiro nome do cliente. */
  protected readonly firstName = computed(() => this.profile.displayName().split(' ')[0] ?? '');

  protected readonly vehicles = this.store.vehiclesResource();
  protected readonly vehicle = computed(() => (this.carro() ?? '').trim().toLowerCase());
  /** slug -> "Gol", para os cards dizerem em quais carros a peça serve. */
  protected readonly vehicleNames = computed(
    () => new Map(this.vehicles.value().models.map((model) => [model.slug, model.name])),
  );

  protected readonly filters = signal({ search: '', category: '' });
  protected readonly filtersForm = form(this.filters, (path) => debounce(path.search, 350));
  /** Volta para a página 1 quando a busca, a categoria ou o carro mudam. */
  protected readonly page = linkedSignal({
    source: () => ({ ...this.filters(), vehicle: this.vehicle() }),
    computation: () => 1,
  });

  protected readonly catalog = this.store.catalogResource(() => ({
    ...this.filters(),
    vehicle: this.vehicle(),
    page: this.page(),
    pageSize: PAGE_SIZE,
  }));
  protected readonly categories = this.store.categoriesResource();

  /** Título da seção: categoria, carro escolhido ou "todas". */
  protected readonly sectionTitle = computed(() => {
    const category = this.filters().category;
    const vehicle = this.vehicle();
    const carName = vehicle === GENERIC_VEHICLE ? 'Genéricas' : this.vehicleNames().get(vehicle);
    if (category && carName) return `${category} · ${carName}`;
    if (category) return category;
    if (vehicle === GENERIC_VEHICLE) return 'Peças genéricas';
    return carName ? `Peças para ${carName}` : 'Todas as peças';
  });

  /**
   * Destaques do banner: a PRIMEIRA página que carregou, guardada. linkedSignal com `previous`
   * mantém o valor quando o cliente filtra — o banner não troca de foto a cada busca.
   */
  protected readonly featured = linkedSignal<CatalogProduct[] | null, CatalogProduct[]>({
    source: () => (this.catalog.hasValue() ? this.catalog.value().items : null),
    computation: (items, previous) => (previous?.value.length ? previous.value : (items ?? [])),
  });

  protected readonly errorMessage = computed(() => {
    const error = this.catalog.error();
    return error ? getErrorMessage(error) : null;
  });

  /** Último produto adicionado, para o aviso rápido "adicionado ao carrinho". */
  protected readonly lastAdded = signal<string | null>(null);
  /** Popup de login (fica no StoreShell): aberto quando o visitante tenta comprar. */
  private readonly loginPrompt = inject(LoginPromptState);

  constructor() {
    effect(() => {
      const productId = this.comprar();
      if (productId && this.auth.isCustomer()) untracked(() => void this.addAfterLogin(productId));
    });
  }

  ngOnInit(): void {
    // Sem carro na URL: abre filtrada pelo último carro escolhido neste navegador.
    const saved = readGarage();
    if (!this.carro() && saved) void this.navigateToCar(saved);
  }

  /** Número de corrida do card: a posição dele no grid inteiro (01, 02... continua na página 2). */
  protected raceNumber(index: number): number {
    return (this.page() - 1) * PAGE_SIZE + index + 1;
  }

  /** Nomes dos carros em que a peça serve (vazio = genérica). */
  protected fitsOf(product: CatalogProduct): string[] {
    const names = this.vehicleNames();
    return product.vehicleSlugs.map((slug) => names.get(slug) ?? slug);
  }

  protected selectVehicle(slug: string): void {
    saveGarage(slug);
    void this.navigateToCar(slug);
  }

  protected selectCategory(category: string): void {
    this.filters.update((filters) => ({ ...filters, category }));
  }

  protected add(product: CatalogProduct): void {
    if (!this.auth.isAuthenticated()) {
      this.loginPrompt.forProduct(product);
      return;
    }
    this.cart.add(product);
    this.lastAdded.set(product.name);
  }

  private navigateToCar(slug: string): Promise<boolean> {
    return this.router.navigate([], {
      queryParams: { carro: slug || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Busca o produto de novo (preço e estoque atuais), põe no carrinho e limpa o `?comprar`. */
  private async addAfterLogin(productId: string): Promise<void> {
    try {
      const product = await this.store.getProduct(productId);
      if (product.available && this.cart.quantityOf(product.id) === 0) {
        this.cart.add(product);
        this.lastAdded.set(product.name);
      }
    } catch {
      // Produto saiu da vitrine nesse meio-tempo: só segue sem adicionar.
    }
    await this.router.navigate([], { queryParams: { comprar: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}

function readGarage(): string {
  try {
    return localStorage.getItem(GARAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveGarage(slug: string): void {
  try {
    if (slug) localStorage.setItem(GARAGE_KEY, slug);
    else localStorage.removeItem(GARAGE_KEY);
  } catch {
    // Sem storage a loja só não lembra o carro na próxima visita.
  }
}
