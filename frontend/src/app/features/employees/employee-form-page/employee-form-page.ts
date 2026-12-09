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
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { EMAIL_PATTERN, EMAIL_PATTERN_MESSAGE, PASSWORD_PATTERN } from '@shared/utils/validation';
import { EmployeeGoals } from '../employee-goals/employee-goals';
import type { Employee } from '../employee.models';
import { EmployeesService } from '../employees.service';

interface EmployeeFormModel {
  name: string;
  email: string;
  commissionRate: number | null;
  hiredAt: string;
  active: boolean;
  /** Criar (ou liberar) o login de vendedor deste funcionário. */
  createLogin: boolean;
  password: string;
}

function emptyModel(): EmployeeFormModel {
  return {
    name: '',
    email: '',
    commissionRate: 5,
    hiredAt: new Date().toISOString().slice(0, 10),
    active: true,
    // Vendedor = funcionário: por padrão o novo funcionário já ganha o próprio login.
    createLogin: true,
    password: '',
  };
}

function toFormModel(employee: Employee): EmployeeFormModel {
  return {
    name: employee.name,
    email: employee.email ?? '',
    commissionRate: employee.commissionRate,
    hiredAt: employee.hiredAt,
    active: employee.active,
    createLogin: false,
    password: '',
  };
}

@Component({
  selector: 'app-employee-form-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink, EmployeeGoals],
  templateUrl: './employee-form-page.html',
  styleUrl: './employee-form-page.css',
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
  /** Funcionário em edição que já tem login: o e-mail é o login e não pode mudar aqui. */
  protected readonly hasLogin = computed(
    () => this.employeeResource.hasValue() && this.employeeResource.value().hasLogin,
  );

  protected readonly model = linkedSignal<EmployeeFormModel>(() =>
    this.employeeResource.hasValue() ? toFormModel(this.employeeResource.value()) : emptyModel(),
  );

  protected readonly employeeForm = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Informe o nome.' });
      minLength(path.name, 2, { message: 'Mínimo de 2 caracteres.' });
      maxLength(path.name, 120, { message: 'Máximo de 120 caracteres.' });
      email(path.email, { message: 'E-mail inválido.' });
      pattern(path.email, EMAIL_PATTERN, { message: EMAIL_PATTERN_MESSAGE });
      readonly(path.email, () => this.hasLogin());
      // Sem login o e-mail é opcional; com login, ele É o login do vendedor.
      validate(path.email, ({ value, valueOf }) =>
        valueOf(path.createLogin) && !value().trim()
          ? { kind: 'loginEmail', message: 'Informe o e-mail: ele será o login do vendedor.' }
          : undefined,
      );

      required(path.commissionRate, { message: 'Informe a comissão.' });
      min(path.commissionRate, 0, { message: 'Mínimo 0%.' });
      max(path.commissionRate, 100, { message: 'Máximo 100%.' });

      required(path.hiredAt, { message: 'Informe a data de admissão.' });
      readonly(path.hiredAt, () => this.isEdit());
      hidden(path.active, () => !this.isEdit());

      // Login: escondido quando o funcionário já tem acesso; a senha só vale se for criar o login.
      hidden(path.createLogin, () => this.hasLogin());
      hidden(path.password, ({ valueOf }) => this.hasLogin() || !valueOf(path.createLogin));
      validate(path.password, ({ value, valueOf }) => {
        if (!valueOf(path.createLogin) || this.hasLogin()) return undefined;
        if (value().length < 8) return { kind: 'minLength', message: 'A senha deve ter ao menos 8 caracteres.' };
        return PASSWORD_PATTERN.test(value()) ? undefined : { kind: 'pattern', message: 'Use letras e números.' };
      });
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
          const password = value.createLogin && !this.hasLogin() ? value.password : null;
          try {
            const id = this.id();
            if (id) {
              await this.employees.update(id, { ...base, active: value.active });
              if (password) await this.employees.grantLogin(id, password);
            } else {
              await this.employees.create({ ...base, hiredAt: value.hiredAt, password });
            }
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
