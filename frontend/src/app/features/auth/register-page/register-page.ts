import { Component, inject, input, signal } from '@angular/core';
import {
  email,
  form,
  FormField,
  FormRoot,
  maxLength,
  minLength,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { toServerError } from '@core/api/api-error';
import type { RegisterPayload } from '@core/auth/auth.models';
import { AuthService } from '@core/auth/auth.service';
import { BRAND } from '@core/brand';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { EMAIL_PATTERN, EMAIL_PATTERN_MESSAGE, PASSWORD_PATTERN } from '@shared/utils/validation';

/** Modelo do FORMULÁRIO (tem confirmação de senha), diferente do payload enviado à API. */
interface RegisterFormModel extends RegisterPayload {
  confirmPassword: string;
}

@Component({
  selector: 'app-register-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink],
  templateUrl: './register-page.html',
  styleUrl: '../auth-page.css',
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly brand = BRAND;

  /** Para onde voltar depois do login (ex.: a vitrine com o produto escolhido). Repassado ao login. */
  readonly returnUrl = input<string>();

  protected readonly model = signal<RegisterFormModel>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  protected readonly registerForm = form(
    this.model,
    (path) => {
      required(path.name, { message: 'Informe seu nome.' });
      minLength(path.name, 2, { message: 'O nome deve ter ao menos 2 caracteres.' });
      maxLength(path.name, 120, { message: 'Máximo de 120 caracteres.' });

      required(path.email, { message: 'Informe o e-mail.' });
      email(path.email, { message: 'E-mail inválido.' });
      pattern(path.email, EMAIL_PATTERN, { message: EMAIL_PATTERN_MESSAGE });

      required(path.password, { message: 'Crie uma senha.' });
      minLength(path.password, 8, { message: 'A senha deve ter ao menos 8 caracteres.' });
      pattern(path.password, PASSWORD_PATTERN, { message: 'Use letras e números.' });

      // Validação entre campos: `valueOf` lê o valor de OUTRO campo e cria dependência reativa,
      // então a confirmação é revalidada automaticamente quando a senha muda.
      validate(path.confirmPassword, ({ value, valueOf }) =>
        value() === valueOf(path.password)
          ? undefined
          : { kind: 'passwordMismatch', message: 'As senhas não conferem.' },
      );
    },
    {
      submission: {
        action: async (field) => {
          const { confirmPassword: _ignored, ...payload } = field().value();
          try {
            await this.auth.register(payload);
            // O login valida o returnUrl (só caminhos internos), então aqui só repassamos.
            await this.router.navigate(['/login'], { queryParams: { registered: true, returnUrl: this.returnUrl() } });
            return undefined;
          } catch (error) {
            return toServerError(error);
          }
        },
      },
    },
  );
}
