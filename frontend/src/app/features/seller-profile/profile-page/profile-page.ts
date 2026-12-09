import { Component, computed, inject } from '@angular/core';
import { getErrorMessage } from '@core/api/api-error';
import type { Employee } from '@features/employees/employee.models';
import { ChangePasswordForm } from '@shared/components/change-password-form/change-password-form';
import { GoalProgress } from '../goal-progress/goal-progress';
import { PerformanceHistory } from '../performance-history/performance-history';
import { ProfileCard } from '../profile-card/profile-card';
import { RecentSales } from '../recent-sales/recent-sales';
import { SellerProfileService } from '../seller-profile.service';
import { SellerProfileState } from '../seller-profile.state';

/**
 * "Meu perfil" do vendedor (aberto pelo ícone do balcão): página CONTÊINER — busca os dados e
 * repassa para os componentes de apresentação (cartão do perfil, meta do mês, histórico,
 * últimas vendas, troca de senha). É aqui, e só aqui, que ficam comissão, meta e contato.
 */
@Component({
  selector: 'app-profile-page',
  imports: [ProfileCard, GoalProgress, PerformanceHistory, RecentSales, ChangePasswordForm],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css',
})
export class ProfilePage {
  /** Mesmo estado do ícone do topo: trocar a foto aqui já atualiza o ícone. */
  protected readonly profile = inject(SellerProfileState);
  protected readonly performance = inject(SellerProfileService).performanceResource();

  protected readonly loadError = computed(() => {
    const performanceError = this.performance.error();
    return (
      this.profile.error() ??
      (performanceError ? getErrorMessage(performanceError, 'Não foi possível carregar seu desempenho.') : null)
    );
  });

  constructor() {
    void this.profile.ensureLoaded();
  }

  protected retry(): void {
    void this.profile.reload();
    this.performance.reload();
  }

  /** O histórico mostra os meses fechados + o mês corrente na última coluna. */
  protected readonly allMonths = computed(() => {
    if (!this.performance.hasValue()) return [];
    const { history, current } = this.performance.value();
    return [...history, current];
  });

  /** Foto ou telefone atualizados no cartão: atualiza o estado sem buscar de novo na API. */
  protected onProfileChanged(employee: Employee): void {
    this.profile.set(employee);
  }
}
