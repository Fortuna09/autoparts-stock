import { Component, computed, input, type Signal } from '@angular/core';
import type { ValidationError } from '@angular/forms/signals';

/** Contrato mínimo de um FieldState — permite reutilizar o componente com qualquer campo. */
export interface FieldStateLike {
  errors: Signal<readonly ValidationError[]>;
  touched: Signal<boolean>;
  invalid: Signal<boolean>;
}

/**
 * Mostra as mensagens de erro de um campo do Signal Forms depois que ele foi tocado.
 * Uso: <app-field-errors [state]="productForm.name()" />
 */
@Component({
  selector: 'app-field-errors',
  template: `
    @if (visible()) {
      @for (error of state().errors(); track error.kind) {
        <small class="field-error">{{ error.message ?? 'Valor inválido.' }}</small>
      }
    }
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class FieldErrors {
  readonly state = input.required<FieldStateLike>();
  protected readonly visible = computed(() => this.state().touched() && this.state().invalid());
}
