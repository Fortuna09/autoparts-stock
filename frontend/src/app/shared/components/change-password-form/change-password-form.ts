import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, minLength, pattern, required, validate } from '@angular/forms/signals';
import { toServerError } from '@core/api/api-error';
import type { ChangePasswordPayload } from '@core/auth/auth.models';
import { AuthService } from '@core/auth/auth.service';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { PASSWORD_PATTERN } from '@shared/utils/validation';

interface PasswordFormModel extends ChangePasswordPayload {
  confirmPassword: string;
}

const EMPTY: PasswordFormModel = { currentPassword: '', newPassword: '', confirmPassword: '' };

/**
 * Troca de senha do usuário logado — usada pelo cliente (Minha conta) e pelo vendedor (Meu perfil).
 * Avisos específicos de cada tela entram por projeção de conteúdo: <app-change-password-form>aviso</...>
 */
@Component({
  selector: 'app-change-password-form',
  imports: [FormField, FormRoot, FieldErrors],
  templateUrl: './change-password-form.html',
  styleUrl: './change-password-form.css',
})
export class ChangePasswordForm {
  private readonly auth = inject(AuthService);
  protected readonly changed = signal(false);

  protected readonly model = signal<PasswordFormModel>({ ...EMPTY });
  protected readonly passwordForm = form(
    this.model,
    (path) => {
      required(path.currentPassword, { message: 'Informe a senha atual.' });
      required(path.newPassword, { message: 'Crie uma nova senha.' });
      minLength(path.newPassword, 8, { message: 'A senha deve ter ao menos 8 caracteres.' });
      pattern(path.newPassword, PASSWORD_PATTERN, { message: 'Use letras e números.' });
      validate(path.newPassword, ({ value, valueOf }) =>
        value() && value() === valueOf(path.currentPassword)
          ? { kind: 'samePassword', message: 'A nova senha deve ser diferente da atual.' }
          : undefined,
      );
      validate(path.confirmPassword, ({ value, valueOf }) =>
        value() === valueOf(path.newPassword)
          ? undefined
          : { kind: 'passwordMismatch', message: 'As senhas não conferem.' },
      );
    },
    {
      submission: {
        action: async (field) => {
          const { currentPassword, newPassword } = field().value();
          this.changed.set(false);
          try {
            await this.auth.changePassword({ currentPassword, newPassword });
            field().reset({ ...EMPTY });
            this.changed.set(true);
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );
}
