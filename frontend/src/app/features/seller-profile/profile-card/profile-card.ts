import { DatePipe, PercentPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { form, FormField, FormRoot, pattern } from '@angular/forms/signals';
import { getErrorMessage, toServerError } from '@core/api/api-error';
import type { Employee } from '@features/employees/employee.models';
import { avatarUrl, EmployeesService } from '@features/employees/employees.service';
import { Avatar } from '@shared/components/avatar/avatar';
import { FieldErrors } from '@shared/components/field-errors/field-errors';

const MAX_AVATAR_BYTES = 1024 * 1024;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Mesma regra do backend: DDD + número, com ( ) - + e espaços opcionais. */
const PHONE_PATTERN = /^\+?[\d\s().-]{10,20}$/;

/**
 * Cartão do perfil: foto (enviar/remover), dados do cadastro (só leitura, mantidos pelo admin)
 * e o telefone/WhatsApp, que o próprio vendedor edita.
 */
@Component({
  selector: 'app-profile-card',
  imports: [FormField, FormRoot, FieldErrors, Avatar, DatePipe, PercentPipe],
  templateUrl: './profile-card.html',
  styleUrl: './profile-card.css',
})
export class ProfileCard {
  private readonly employees = inject(EmployeesService);

  readonly employee = input.required<Employee>();
  /** Emite o cadastro atualizado (nova foto ou telefone) para a página atualizar o estado. */
  readonly changed = output<Employee>();

  protected readonly photoUrl = computed(() => avatarUrl(this.employee()));
  protected readonly uploading = signal(false);
  protected readonly photoError = signal<string | null>(null);
  protected readonly saved = signal(false);

  // ---------- Telefone ----------
  protected readonly contact = linkedSignal(() => ({ phone: this.employee().phone ?? '' }));
  protected readonly contactForm = form(
    this.contact,
    (path) => {
      pattern(path.phone, PHONE_PATTERN, { message: 'Use DDD + número, ex.: (11) 98888-7777.' });
    },
    {
      submission: {
        action: async (field) => {
          this.saved.set(false);
          try {
            const updated = await this.employees.updateMyContact(field().value().phone.trim() || null);
            this.changed.emit(updated);
            this.saved.set(true);
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );

  // ---------- Foto ----------
  protected async onFileSelected(event: Event): Promise<void> {
    const inputElement = event.target as HTMLInputElement;
    const file = inputElement.files?.[0];
    inputElement.value = ''; // permite escolher o mesmo arquivo de novo depois
    if (!file) return;

    // Validação rápida no navegador; a API confere de novo (inclusive o conteúdo do arquivo).
    if (!ACCEPTED_TYPES.includes(file.type)) {
      this.photoError.set('Escolha uma imagem PNG, JPEG ou WEBP.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      this.photoError.set('A foto deve ter no máximo 1 MB.');
      return;
    }

    await this.runPhotoAction(() => this.employees.uploadMyAvatar(file));
  }

  protected async removePhoto(): Promise<void> {
    await this.runPhotoAction(() => this.employees.removeMyAvatar());
  }

  private async runPhotoAction(action: () => Promise<Employee>): Promise<void> {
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
