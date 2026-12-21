import { Injectable, signal } from '@angular/core';

const GARAGE_KEY = 'autoparts.garage';

/** Último carro escolhido (só neste navegador): a página inicial oferece voltar às peças dele. */
@Injectable({ providedIn: 'root' })
export class Garage {
  private readonly state = signal(read());

  /** Slug do carro ("gol") ou "" se nenhum foi escolhido. */
  readonly vehicle = this.state.asReadonly();

  remember(slug: string): void {
    this.state.set(slug);
    try {
      if (slug) localStorage.setItem(GARAGE_KEY, slug);
      else localStorage.removeItem(GARAGE_KEY);
    } catch {
      // Sem storage a loja só não lembra o carro na próxima visita.
    }
  }
}

function read(): string {
  try {
    return localStorage.getItem(GARAGE_KEY) ?? '';
  } catch {
    return '';
  }
}
