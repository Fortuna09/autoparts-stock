import { Component, computed, input, signal } from '@angular/core';

/**
 * Foto redonda da pessoa, com as iniciais como reserva (sem foto ou se a imagem falhar).
 * Uso: <app-avatar [name]="employee.name" [src]="url" size="lg" />
 */
@Component({
  selector: 'app-avatar',
  templateUrl: './avatar.html',
  styleUrl: './avatar.css',
  // Classes por binding individual: não apaga classes que quem usa o componente colocar nele.
  host: {
    '[class.avatar-sm]': 'size() === "sm"',
    '[class.avatar-md]': 'size() === "md"',
    '[class.avatar-lg]': 'size() === "lg"',
  },
})
export class Avatar {
  readonly name = input.required<string>();
  readonly src = input<string | null>(null);
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  /** Imagem que falhou ao carregar (ex.: removida em outra aba) volta para as iniciais. */
  protected readonly failedSrc = signal<string | null>(null);

  protected readonly showImage = computed(() => !!this.src() && this.src() !== this.failedSrc());

  protected readonly initials = computed(() => {
    const parts = this.name().trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? '?';
    const last = parts.length > 1 ? parts[parts.length - 1]![0] : '';
    return (first + last).toUpperCase();
  });
}
