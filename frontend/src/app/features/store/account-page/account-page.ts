import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { ChangePasswordForm } from '@shared/components/change-password-form/change-password-form';

/**
 * "Minha conta" do cliente: dados do perfil e troca de senha — é aqui que quem foi cadastrado
 * no balcão substitui a senha temporária pela própria.
 */
@Component({
  selector: 'app-account-page',
  imports: [DatePipe, ChangePasswordForm],
  templateUrl: './account-page.html',
  styleUrl: './account-page.css',
})
export class AccountPage {
  protected readonly auth = inject(AuthService);
}
