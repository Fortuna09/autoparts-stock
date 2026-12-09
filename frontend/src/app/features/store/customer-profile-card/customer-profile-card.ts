import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, minLength, pattern, required } from '@angular/forms/signals';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import { Avatar } from '@shared/components/avatar/avatar';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import type { CustomerProfile } from '../store.models';
import { customerAvatarUrl, StoreService } from '../store.service';

const MAX_AVATAR_BYTES = 1024 * 1024;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const PHONE_PATTERN = /^\+?[\d\s().-]{10,20}$/;

/** Cartão do perfil do cliente: foto e os dados que ele mesmo mantém (nome e telefone). */
@Component({
  selector: 'app-customer-profile-card',
  imports: [FormField, FormRoot, FieldErrors, Avatar, DatePipe],
  templateUrl: './customer-profile-card.html',
  styleUrl: './customer-profile-card.css',
})
export class CustomerProfileCard {
  private readonly store = inject(StoreService);

  readonly profile = input.required<CustomerProfile>();
  /** Emite o perfil atualizado (foto, nome ou telefone). */
  readonly changed = output<CustomerProfile>();

  protected readonly photoUrl = computed(() => customerAvatarUrl(this.profile()));
  protected readonly uploading = signal(false);
  protected readonly photoError = signal<string | null>(null);
  protected readonly saved = signal(false);

  protected readonly model = linkedSignal(() => ({ name: this.profile().name, phone: this.profile().phone ?? '' }));
  protected readonly profileForm = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Informe seu nome.' });
      minLength(path.name, 2, { message: 'Mínimo de 2 caracteres.' });
      maxLength(path.name, 120, { message: 'Máximo de 120 caracteres.' });
      pattern(path.phone, PHONE_PATTERN, { message: 'Use DDD + número, ex.: (11) 98888-7777.' });
    },
    {
      submission: {
        action: async (field) => {
          const { name, phone } = field().value();
          this.saved.set(false);
          try {
            this.changed.emit(await this.store.updateProfile({ name: name.trim(), phone: phone.trim() || null }));
            this.saved.set(true);
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );

  protected async onFileSelected(event: Event): Promise<void> {
    const inputElement = event.target as HTMLInputElement;
    const file = inputElement.files?.[0];
    inputElement.value = '';
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) {
      this.photoError.set('Escolha uma imagem PNG, JPEG ou WEBP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      this.photoError.set('A foto deve ter no máximo 1 MB.');
      return;
    }
    await this.runPhotoAction(() => this.store.uploadAvatar(file));
  }

  protected async removePhoto(): Promise<void> {
    await this.runPhotoAction(() => this.store.removeAvatar());
  }

  private async runPhotoAction(action: () => Promise<CustomerProfile>): Promise<void> {
    this.uploading.set(true);
    this.photoError.set(null);
    try {
      this.changed.emit(await action());
    } catch (error) {
      this.photoError.set(getErrorMessage(error));
    } finally {
      this.uploading.set(false);
    }
  }
}
