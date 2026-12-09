import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SellerProfileState } from '@features/seller-profile/seller-profile.state';
import { SaleDraft } from '../sale-draft.service';
import { SellerMenu } from '../seller-menu/seller-menu';

/**
 * Layout do vendedor (balcão): topo enxuto com só o que é venda — Nova venda e Produtos — e o
 * ícone do vendedor, que reúne o resto (perfil, minhas vendas, sair). Sem menu lateral.
 */
@Component({
  selector: 'app-seller-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SellerMenu],
  templateUrl: './seller-shell.html',
  styleUrl: './seller-shell.css',
})
export class SellerShell {
  protected readonly draft = inject(SaleDraft);

  constructor() {
    // Foto e nome do vendedor para o ícone do topo.
    void inject(SellerProfileState).ensureLoaded();
  }
}
