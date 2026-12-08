import { Component, inject, model, signal } from '@angular/core';
import { debounce, email, form, FormField, FormRoot, maxLength, minLength, pattern, required } from '@angular/forms/signals';
import { toServerError } from '@core/api/api-error';
import type { User } from '@core/auth/auth.models';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { EMAIL_PATTERN, EMAIL_PATTERN_MESSAGE } from '@shared/utils/validation';
import type { CreateCustomerPayload, CustomerRef } from '../customer.models';
import { CustomersService } from '../customers.service';

type Mode = 'search' | 'create';

const MIN_SEARCH_LENGTH = 2;

/**
 * Escolha do cliente na tela de venda, com two-way binding: <app-customer-picker [(customer)]="..." />.
 * - "Buscar": encontra uma conta existente por nome ou e-mail.
 * - "Cadastrar": o vendedor cria a conta na hora; a API devolve uma senha temporária que é
 *   exibida UMA vez para ser repassada ao cliente, que a troca no perfil da loja online.
 */
@Component({
  selector: 'app-customer-picker',
  imports: [FormField, FormRoot, FieldErrors],
  templateUrl: './customer-picker.html',
  styleUrl: './customer-picker.css',
})
export class CustomerPicker {
  private readonly customers = inject(CustomersService);

  /** Cliente vinculado à venda (null = venda sem conta de cliente). */
  readonly customer = model<CustomerRef | null>(null);

  protected readonly mode = signal<Mode>('search');

  // ---------- Busca ----------
  protected readonly search = signal({ term: '' });
  protected readonly searchForm = form(this.search, (path) => debounce(path.term, 300));
  protected readonly results = this.customers.searchResource(() => {
    const term = this.search().term.trim();
    return term.length >= MIN_SEARCH_LENGTH ? { search: term, page: 1, pageSize: 5 } : undefined;
  });
  protected readonly minSearchLength = MIN_SEARCH_LENGTH;

  // ---------- Cadastro no balcão ----------
  /** Senha temporária da conta recém-criada (fica visível até o vendedor fechar o aviso). */
  protected readonly temporaryPassword = signal<string | null>(null);
  protected readonly copied = signal(false);

  protected readonly newCustomer = signal<CreateCustomerPayload>({ name: '', email: '' });
  protected readonly createForm = form(
    this.newCustomer,
    (path) => {
      required(path.name, { message: 'Informe o nome do cliente.' });
      minLength(path.name, 2, { message: 'O nome deve ter ao menos 2 caracteres.' });
      maxLength(path.name, 120, { message: 'Máximo de 120 caracteres.' });
      required(path.email, { message: 'Informe o e-mail do cliente.' });
      email(path.email, { message: 'E-mail inválido.' });
      pattern(path.email, EMAIL_PATTERN, { message: EMAIL_PATTERN_MESSAGE });
    },
    {
      submission: {
        action: async (field) => {
          try {
            const { customer, temporaryPassword } = await this.customers.create(field().value());
            this.select(customer);
            this.temporaryPassword.set(temporaryPassword);
            this.newCustomer.set({ name: '', email: '' });
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );

  protected setMode(mode: Mode): void {
    this.mode.set(mode);
  }

  protected select(user: Pick<User, 'id' | 'name' | 'email'>): void {
    this.customer.set({ id: user.id, name: user.name, email: user.email });
  }

  protected clear(): void {
    this.customer.set(null);
    this.temporaryPassword.set(null);
    this.copied.set(false);
    this.search.set({ term: '' });
  }

  protected async copyPassword(password: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(password);
      this.copied.set(true);
    } catch {
      // Sem permissão de área de transferência: o vendedor ainda pode ler a senha na tela.
      this.copied.set(false);
    }
  }

  protected dismissPassword(): void {
    this.temporaryPassword.set(null);
    this.copied.set(false);
  }
}
