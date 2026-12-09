import { NotFoundError } from '../../../../shared/domain/errors.js';
import { createImage, type StoredImage } from '../../../../shared/domain/image.js';
import { normalizePhone } from '../../../../shared/domain/phone.js';
import type { User } from '../../domain/user.js';
import type { UserRepository } from '../../domain/user-repository.js';
import type { CustomerProfileRepository } from '../../domain/customer-profile-repository.js';

export const CUSTOMER_AVATAR_MAX_BYTES = 1024 * 1024; // 1 MB

export interface CustomerAvatarStore {
  find(userId: string): Promise<StoredImage | null>;
  save(userId: string, image: StoredImage): Promise<void>;
  remove(userId: string): Promise<void>;
}

export interface CustomerProfileDto {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  /** Versão da foto ou null: `/api/store/profile/avatar?v=<versão>`. */
  avatarVersion: number | null;
  mustChangePassword: boolean;
  createdAt: string;
}

/**
 * Perfil do CLIENTE na loja online: nome, telefone/WhatsApp e foto — mantidos por ele mesmo.
 * Sempre resolvido pelo login: um cliente nunca lê nem altera o perfil de outro.
 */
export class CustomerProfileUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly profiles: CustomerProfileRepository,
    private readonly avatars: CustomerAvatarStore,
  ) {}

  async get(userId: string): Promise<CustomerProfileDto> {
    return this.toDto(await this.customer(userId));
  }

  async update(userId: string, changes: { name?: string; phone?: string | null }): Promise<CustomerProfileDto> {
    const user = await this.customer(userId);
    if (changes.name !== undefined) {
      user.rename(changes.name);
      await this.users.update(user);
    }
    if (changes.phone !== undefined) {
      await this.profiles.savePhone(user.id, normalizePhone(changes.phone));
    }
    return this.toDto(user);
  }

  async setAvatar(userId: string, contentType: string, data: Buffer): Promise<CustomerProfileDto> {
    const user = await this.customer(userId);
    await this.avatars.save(user.id, createImage(contentType, data, CUSTOMER_AVATAR_MAX_BYTES));
    return this.toDto(user);
  }

  async removeAvatar(userId: string): Promise<CustomerProfileDto> {
    const user = await this.customer(userId);
    await this.avatars.remove(user.id);
    return this.toDto(user);
  }

  async getAvatar(userId: string): Promise<StoredImage> {
    const avatar = await this.avatars.find(userId);
    if (!avatar) throw new NotFoundError('Foto');
    return avatar;
  }

  private async customer(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user || user.role !== 'CUSTOMER') throw new NotFoundError('Cliente');
    return user;
  }

  private async toDto(user: User): Promise<CustomerProfileDto> {
    const profile = await this.profiles.find(user.id);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: profile.phone,
      avatarVersion: profile.avatarUpdatedAt?.getTime() ?? null,
      mustChangePassword: user.mustChangePassword,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
