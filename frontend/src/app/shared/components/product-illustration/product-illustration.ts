import { Component, computed, input } from '@angular/core';

type Kind =
  | 'wheel'
  | 'suspension'
  | 'exhaust'
  | 'performance'
  | 'lighting'
  | 'aero'
  | 'interior'
  | 'brakes'
  | 'visual'
  | 'generic';

/** Categoria do catálogo -> desenho. Categorias novas caem no desenho genérico. */
const KIND_BY_CATEGORY: Record<string, Kind> = {
  rodas: 'wheel',
  suspensão: 'suspension',
  escapamento: 'exhaust',
  performance: 'performance',
  iluminação: 'lighting',
  aerodinâmica: 'aero',
  interior: 'interior',
  freios: 'brakes',
  visual: 'visual',
};

/** Cor fixa por categoria: cada categoria tem sempre o mesmo tom. */
const TONES = ['#ea580c', '#0f766e', '#4338ca', '#b45309', '#be123c', '#0369a1', '#4d7c0f', '#7c3aed'];

export function categoryTone(category: string): string {
  let hash = 0;
  for (const char of category) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return TONES[Math.abs(hash) % TONES.length]!;
}

/**
 * Ilustração vetorial da categoria, usada quando o produto ainda não tem foto.
 * SVG desenhado no próprio template (sem arquivos externos): escala bem em qualquer tamanho.
 */
@Component({
  selector: 'app-product-illustration',
  templateUrl: './product-illustration.html',
  styleUrl: './product-illustration.css',
  host: { '[style.--tone]': 'tone()', role: 'img', '[attr.aria-label]': '"Ilustração: " + category()' },
})
export class ProductIllustration {
  readonly category = input.required<string>();

  protected readonly kind = computed<Kind>(() => KIND_BY_CATEGORY[this.category().trim().toLowerCase()] ?? 'generic');
  protected readonly tone = computed(() => categoryTone(this.category()));
}
