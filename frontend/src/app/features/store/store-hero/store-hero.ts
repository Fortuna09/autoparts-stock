import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CATALOG_PATH } from '../store-location.service';

/** Banner da página inicial: chamada à esquerda e foto à direita (`public/store/hero.jpg`). */
@Component({
  selector: 'app-store-hero',
  imports: [RouterLink],
  templateUrl: './store-hero.html',
  styleUrl: './store-hero.css',
})
export class StoreHero {
  protected readonly catalogPath = CATALOG_PATH;
}
