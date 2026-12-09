import { Component, inject } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { ChangePasswordForm } from '@shared/components/change-password-form/change-password-form';
import { CustomerProfileCard } from '../customer-profile-card/customer-profile-card';
import { CustomerProfileState } from '../customer-profile.state';
import { PurchaseSummary } from '../purchase-summary/purchase-summary';
import { RecentOrders } from '../recent-orders/recent-orders';
import type { CustomerProfile } from '../store.models';
import { StoreService } from '../store.service';

/**
 * "Meu perfil" do cliente — página CONTÊINER: busca os dados e repassa para os componentes
 * (cartão do perfil, resumo de compras, pedidos recentes e troca de senha).
 */
@Component({
  selector: 'app-store-profile-page',
  imports: [CustomerProfileCard, PurchaseSummary, RecentOrders, ChangePasswordForm],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css',
})
export class StoreProfilePage {
  protected readonly auth = inject(AuthService);
  protected readonly state = inject(CustomerProfileState);
  protected readonly summary = inject(StoreService).summaryResource();

  constructor() {
    void this.state.ensureLoaded();
  }

  /** Perfil atualizado no cartão: o estado compartilhado atualiza também o ícone do cabeçalho. */
  protected onProfileChanged(profile: CustomerProfile): void {
    this.state.set(profile);
  }
}
