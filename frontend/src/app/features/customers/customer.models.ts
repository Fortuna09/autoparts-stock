import type { PageQuery } from '@core/api/api.models';
import type { User } from '@core/auth/auth.models';

/** Cliente escolhido para a venda (só o necessário para exibir e vincular). */
export interface CustomerRef {
  id: string;
  name: string;
  email: string;
}

export interface CreateCustomerPayload {
  name: string;
  email: string;
}

/** Resposta do cadastro no balcão: a senha temporária só existe nesta resposta. */
export interface CounterSignupResult {
  customer: User;
  temporaryPassword: string;
}

export interface CustomerFilters extends PageQuery {
  search: string;
}
