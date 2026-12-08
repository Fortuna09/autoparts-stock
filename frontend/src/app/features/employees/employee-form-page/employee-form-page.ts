import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import {
  email,
  form,
  FormField,
  FormRoot,
  hidden,
  max,
  maxLength,
  min,
  minLength,
  pattern,
  readonly,
  required,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { EMAIL_PATTERN, EMAIL_PATTERN_MESSAGE } from '@shared/utils/validation';
import type { Employee } from '../employee.models';
import { EmployeesService } from '../employees.service';

interface EmployeeFormModel {
  name: string;
  email: string;
  commissionRate: number | null;
  hiredAt: string;
  active: boolean;
}

function emptyModel(): EmployeeFormModel {
  return { name: '', email: '', commissionRate: 5, hiredAt: new Date().toISOString().slice(0, 10), active: true };
}

function toFormModel(employee: Employee): EmployeeFormModel {
  return {
    name: employee.name,
    email: employee.email ?? '',
    commissionRate: employee.commissionRate,
    hiredAt: employee.hiredAt,
    active: employee.active,
  };
}

@Component({
  selector: 'app-employee-form-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink],
  templateUrl: './employee-form-page.html',
})
export class EmployeeFormPage {
  private readonly employees = inject(EmployeesService);
  private readonly router = inject(Router);

  readonly id = input<string>();
  protected readonly isEdit = computed(() => this.id() !== undefined);

  protected readonly employeeResource = this.employees.employeeResource(() => this.id());
  protected readonly loadError = computed(() => {
    const error = this.employeeResource.error();
    return error ? getErrorMessage(error, 'Funcionário não encontrado.') : null;
  });

  protected readonly model = linkedSignal<EmployeeFormModel>(() =>
    this.employeeResource.hasValue() ? toFormModel(this.employeeResource.value()) : emptyModel(),
  );

  protected readonly employeeForm = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Informe o nome.' });
      minLength(path.name, 2, { message: 'Mínimo de 2 caracteres.' });
      maxLength(path.name, 120, { message: 'Máximo de 120 caracteres.' });
      // E-mail é opcional, mas se preenchido precisa ser válido.
      email(path.email, { message: 'E-mail inválido.' });
      pattern(path.email, EMAIL_PATTERN, { message: EMAIL_PATTERN_MESSAGE });

      required(path.commissionRate, { message: 'Informe a comissão.' });
      min(path.commissionRate, 0, { message: 'Mínimo 0%.' });
      max(path.commissionRate, 100, { message: 'Máximo 100%.' });

      required(path.hiredAt, { message: 'Informe a data de admissão.' });
      readonly(path.hiredAt, () => this.isEdit());
      hidden(path.active, () => !this.isEdit());
    },
    {
      submission: {
        action: async (field) => {
          const value = field().value();
          const base = {
            name: value.name.trim(),
            email: value.email.trim() || null,
            commissionRate: value.commissionRate ?? 0,
          };
          try {
            const id = this.id();
            if (id) await this.employees.update(id, { ...base, active: value.active });
            else await this.employees.create({ ...base, hiredAt: value.hiredAt });
            await this.router.navigate(['/employees']);
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );
}
