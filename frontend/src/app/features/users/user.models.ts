import type { PageQuery } from '@core/api/api.models';
import type { RegisterPayload, UserRole } from '@core/auth/auth.models';

export interface CreateUserPayload extends RegisterPayload {
  role: UserRole;
}

export interface UpdateUserPayload {
  name?: string;
  role?: UserRole;
  active?: boolean;
}

export interface UserFilters extends PageQuery {
  search: string;
  role: UserRole | '';
}
