import { createPage, type Page } from '../../../../shared/application/pagination.js';
import type { UserListFilter, UserRepository } from '../../domain/user-repository.js';
import { toUserDto, type UserDto } from '../user-dto.js';

export class ListUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(filter: UserListFilter): Promise<Page<UserDto>> {
    const { items, total } = await this.users.list(filter);
    return createPage(items.map(toUserDto), total, filter);
  }
}
