import { Component, computed, inject } from '@angular/core';
import { getErrorMessage } from '@core/api/api-error';
import type { Employee } from '@features/employees/employee.models';
import { EmployeesService } from '@features/employees/employees.service';
import { ChangePasswordForm } from '@shared/components/change-password-form/change-password-form';
import { GoalProgress } from '../goal-progress/goal-progress';
import { PerformanceHistory } from '../performance-history/performance-history';
import { ProfileCard } from '../profile-card/profile-card';
import { RecentSales } from '../recent-sales/recent-sales';
import { SellerProfileService } from '../seller-profile.service';

/**
 * "Meu perfil" do vendedor: página CONTÊINER — busca os dados e repassa para os componentes
 * de apresentação (cartão do perfil, meta do mês, histórico, últimas vendas, troca de senha).
 */
@Component({
  selector: 'app-profile-page',
  imports: [ProfileCard, GoalProgress, PerformanceHistory, RecentSales, ChangePasswordForm],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css',
})
export class ProfilePage {
  protected readonly me = inject(EmployeesService).meResource(() => true);
  protected readonly performance = inject(SellerProfileService).performanceResource();

  protected readonly loadError = computed(() => {
    const error = this.me.error() ?? this.performance.error();
    return error ? getErrorMessage(error, 'Seu login não está ligado a um funcionário.') : null;
  });

  /** O histórico mostra os meses fechados + o mês corrente na última coluna. */
  protected readonly allMonths = computed(() => {
    if (!this.performance.hasValue()) return [];
    const { history, current } = this.performance.value();
    return [...history, current];
  });

  /** Foto ou telefone atualizados no cartão: atualiza o recurso sem buscar de novo na API. */
  protected onProfileChanged(employee: Employee): void {
    this.me.set(employee);
  }
}
