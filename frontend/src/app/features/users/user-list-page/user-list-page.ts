import { DatePipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import {
  debounce,
  email,
  form,
  FormField,
  FormRoot,
  minLength,
  pattern,
  required,
} from '@angular/forms/signals';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { USER_ROLE_LABELS, type User, type UserRole } from '@core/auth/auth.models';
import { AuthService } from '@core/auth/auth.service';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { Pagination } from '@shared/components/pagination/pagination';
import { EMAIL_PATTERN, EMAIL_PATTERN_MESSAGE, PASSWORD_PATTERN } from '@shared/utils/validation';
import type { CreateUserPayload } from '../user.models';
import { UsersService } from '../users.service';

/** Só o admin cadastra a equipe; o perfil padrão do formulário é Vendedor. */
const EMPTY_USER: CreateUserPayload = { name: '', email: '', password: '', role: 'SELLER' };

@Component({
  selector: 'app-user-list-page',
  imports: [FormField, FormRoot, FieldErrors, Pagination, DatePipe],
  templateUrl: './user-list-page.html',
})
export class UserListPage {
  private readonly users = inject(UsersService);
  protected readonly auth = inject(AuthService);
  protected readonly roleLabels = USER_ROLE_LABELS;

  protected readonly filters = signal<{ search: string; role: UserRole | '' }>({ search: '', role: '' });
  protected readonly filtersForm = form(this.filters, (path) => debounce(path.search, 350));
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });

  protected readonly usersResource = this.users.listResource(() => ({
    ...this.filters(),
    page: this.page(),
    pageSize: 15,
  }));
  protected readonly listError = computed(() => {
    const error = this.usersResource.error();
    return error ? getErrorMessage(error) : null;
  });

  protected readonly feedback = signal<{ type: 'success' | 'error'; message: string } | null>(null);
  protected readonly busyUserId = signal<string | null>(null);

  protected readonly newUser = signal<CreateUserPayload>({ ...EMPTY_USER });
  protected readonly userForm = form(
    this.newUser,
    (path) => {
      required(path.name, { message: 'Informe o nome.' });
      minLength(path.name, 2, { message: 'Mínimo de 2 caracteres.' });
      required(path.email, { message: 'Informe o e-mail.' });
      email(path.email, { message: 'E-mail inválido.' });
      pattern(path.email, EMAIL_PATTERN, { message: EMAIL_PATTERN_MESSAGE });
      required(path.password, { message: 'Defina uma senha inicial.' });
      minLength(path.password, 8, { message: 'Mínimo de 8 caracteres.' });
      pattern(path.password, PASSWORD_PATTERN, { message: 'Use letras e números.' });
    },
    {
      submission: {
        action: async (field) => {
          try {
            const created = await this.users.create(field().value());
            this.feedback.set({ type: 'success', message: `Usuário ${created.email} criado.` });
            field().reset({ ...EMPTY_USER });
            this.usersResource.reload();
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );

  /** Promove/rebaixa dentro da equipe (Vendedor ⇄ Administrador). Clientes não entram nessa troca. */
  protected async toggleRole(user: User): Promise<void> {
    await this.runUpdate(user, { role: user.role === 'ADMIN' ? 'SELLER' : 'ADMIN' });
  }

  protected async toggleActive(user: User): Promise<void> {
    await this.runUpdate(user, { active: !user.active });
  }

  private async runUpdate(user: User, changes: Parameters<UsersService['update']>[1]): Promise<void> {
    this.busyUserId.set(user.id);
    this.feedback.set(null);
    try {
      await this.users.update(user.id, changes);
      this.feedback.set({ type: 'success', message: `Usuário ${user.email} atualizado.` });
      this.usersResource.reload();
    } catch (error) {
      this.feedback.set({ type: 'error', message: getErrorMessage(error) });
    } finally {
      this.busyUserId.set(null);
    }
  }
}
