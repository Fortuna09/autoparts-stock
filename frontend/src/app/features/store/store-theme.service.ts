import { ApplicationRef, inject, Injectable, signal } from '@angular/core';

export type StoreThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'autoparts.store-theme';

type DocumentWithTransitions = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Tema da loja online (claro/escuro). Começa pela preferência do sistema e, depois que o
 * cliente escolhe, lembra a escolha no navegador. Vale para visitantes também.
 */
@Injectable({ providedIn: 'root' })
export class StoreTheme {
  private readonly appRef = inject(ApplicationRef);
  private readonly modeState = signal<StoreThemeMode>(initialMode());

  readonly mode = this.modeState.asReadonly();

  /**
   * Alterna o tema. Com a View Transitions API, o tema novo se revela num círculo que nasce no
   * botão (`origin`); sem ela, ou com "reduzir movimento", troca direto.
   */
  toggle(origin?: HTMLElement): void {
    const next: StoreThemeMode = this.modeState() === 'dark' ? 'light' : 'dark';
    const apply = () => {
      this.modeState.set(next);
      save(next);
      // A transição fotografa a página DEPOIS deste callback: o DOM precisa já estar atualizado.
      this.appRef.tick();
    };

    const doc = document as DocumentWithTransitions;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!doc.startViewTransition || reducedMotion) {
      apply();
      return;
    }

    if (origin) {
      const rect = origin.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      // Raio até o canto mais distante da tela: o círculo cobre tudo no fim.
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const root = document.documentElement.style;
      root.setProperty('--reveal-x', `${x}px`);
      root.setProperty('--reveal-y', `${y}px`);
      root.setProperty('--reveal-r', `${radius}px`);
    }
    doc.startViewTransition(apply);
  }
}

function initialMode(): StoreThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // storage bloqueado: segue a preferência do sistema
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function save(mode: StoreThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // sem storage o tema só não é lembrado na próxima visita
  }
}
