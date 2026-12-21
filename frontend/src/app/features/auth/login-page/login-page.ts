import { Component, inject, input, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { toServerError } from '@core/api/api-error';
import type { LoginCredentials } from '@core/auth/auth.models';
import { AuthService } from '@core/auth/auth.service';
import { BRAND } from '@core/brand';
import { FieldErrors } from '@shared/components/field-errors/field-errors';

@Component({
  selector: 'app-login-page',
  imports: [FormField, FormRoot, FieldErrors, RouterLink],
  templateUrl: './login-page.html',
  styleUrl: '../auth-page.css',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly brand = BRAND;

  // Query params chegam como inputs graças ao withComponentInputBinding().
  readonly returnUrl = input<string>();
  readonly expired = input<string>();
  readonly registered = input<string>();

  /** O MODELO é a fonte da verdade: o form só "enxerga" e escreve neste signal. */
  protected readonly credentials = signal<LoginCredentials>({ email: '', password: '' });

  protected readonly loginForm = form(
    this.credentials,
    // Schema: regras de validação declarativas, aplicadas por caminho (path) do modelo.
    (path) => {
      required(path.email, { message: 'Informe o e-mail.' });
      email(path.email, { message: 'E-mail inválido.' });
      required(path.password, { message: 'Informe a senha.' });
    },
    {
      // Disparado pelo [formRoot] no submit — só roda se o formulário estiver válido.
      submission: {
        action: async (field) => {
          try {
            const user = await this.auth.login(field().value());
            await this.router.navigateByUrl(this.safeReturnUrl() ?? this.auth.homeUrl(user));
            return undefined;
          } catch (error) {
            // Erro da API vira erro do formulário (aparece em loginForm().errors()).
            return toServerError(error);
          }
        },
      },
    },
  );

  /**
   * Evita "open redirect": só aceita caminhos internos da aplicação. Sem returnUrl, cada perfil
   * vai para a própria página inicial (cliente para a loja, equipe para a gestão).
   */
  private safeReturnUrl(): string | null {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') ? url : null;
  }
}
