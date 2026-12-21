import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { BRAND } from '@core/brand';
import { AccountMenu } from '../account-menu/account-menu';
import { CartButton } from '../cart-button/cart-button';
import { CartToast } from '../cart-toast/cart-toast';
import { CatalogFacets } from '../catalog-facets.service';
import { CustomerProfileState } from '../customer-profile.state';
import { LoginPrompt } from '../login-prompt/login-prompt';
import { CATALOG_PATH, HOME_PATH, StoreLocation } from '../store-location.service';
import { StoreSearch } from '../store-search/store-search';
import { StoreTheme } from '../store-theme.service';
import { GENERIC_VEHICLE } from '../store.models';

/**
 * Layout da loja online (pública): cabeçalho com a busca, menu de categorias, rodapé e os avisos
 * usados por todas as páginas. Aplica o tema da loja (`.store-theme` + data-theme) em tudo que
 * está dentro dele.
 */
@Component({
  selector: 'app-store-shell',
  imports: [RouterOutlet, RouterLink, AccountMenu, CartButton, CartToast, LoginPrompt, StoreSearch],
  templateUrl: './store-shell.html',
  styleUrl: './store-shell.css',
})
export class StoreShell {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(StoreTheme);
  protected readonly facets = inject(CatalogFacets);
  protected readonly location = inject(StoreLocation);

  protected readonly brand = BRAND;
  protected readonly homePath = HOME_PATH;
  protected readonly catalogPath = CATALOG_PATH;
  protected readonly genericVehicle = GENERIC_VEHICLE;
  protected readonly year = new Date().getFullYear();

  /** "Todos os produtos" fica em destaque na página inicial e na lista sem categoria. */
  protected readonly allProducts = computed(
    () => this.location.isHome() || (this.location.isCatalog() && !this.location.category()),
  );

  constructor() {
    // Foto e nome do cliente para o ícone do cabeçalho (sem login, não faz nada).
    void inject(CustomerProfileState).ensureLoaded();
  }
}
