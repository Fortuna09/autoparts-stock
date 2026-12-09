import { Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, min, required } from '@angular/forms/signals';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { monthLabel } from '@features/seller-profile/seller-profile.models';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { reaisToCents } from '@shared/utils/money';
import { EmployeesService } from '../employees.service';

interface GoalFormModel {
  /** YYYY-MM (valor do <input type="month">) */
  month: string;
  targetReais: number | null;
}

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

/**
 * Metas mensais de faturamento de um vendedor (tela do admin). Definir uma meta para um mês
 * que já tem meta substitui o valor; o vendedor acompanha o progresso em "Meu perfil".
 */
@Component({
  selector: 'app-employee-goals',
  imports: [FormField, FormRoot, FieldErrors, CentsPipe],
  templateUrl: './employee-goals.html',
  styleUrl: './employee-goals.css',
})
export class EmployeeGoals {
  private readonly employees = inject(EmployeesService);

  readonly employeeId = input.required<string>();

  protected readonly goals = this.employees.goalsResource(() => this.employeeId());
  protected readonly rows = computed(() =>
    (this.goals.hasValue() ? this.goals.value() : []).map((goal) => ({ ...goal, label: monthLabel(goal.month, 'long') })),
  );
  protected readonly removing = signal<string | null>(null);
  protected readonly listError = signal<string | null>(null);

  protected readonly model = signal<GoalFormModel>({ month: currentMonth(), targetReais: null });
  protected readonly goalForm = form(
    this.model,
    (path) => {
      required(path.month, { message: 'Escolha o mês.' });
      required(path.targetReais, { message: 'Informe o valor da meta.' });
      min(path.targetReais, 1, { message: 'A meta deve ser maior que zero.' });
    },
    {
      submission: {
        action: async (field) => {
          const { month, targetReais } = field().value();
          try {
            const updated = await this.employees.setGoal(this.employeeId(), month, reaisToCents(targetReais ?? 0));
            this.goals.set(updated);
            this.model.update((value) => ({ ...value, targetReais: null }));
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );

  protected async remove(month: string): Promise<void> {
    this.removing.set(month);
    this.listError.set(null);
    try {
      this.goals.set(await this.employees.setGoal(this.employeeId(), month, null));
    } catch (error) {
      this.listError.set(getErrorMessage(error));
    } finally {
      this.removing.set(null);
    }
  }
}
