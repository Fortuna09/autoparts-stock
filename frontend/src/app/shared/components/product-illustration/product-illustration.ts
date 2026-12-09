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

/**
 * Tom fixo por categoria (cada categoria tem sempre o mesmo). Grafites levemente tingidos:
 * a ilustração é só o "sem foto" e não deve brigar com as fotos reais nem com a marca.
 */
const TONES = ['#2c2c30', '#34302a', '#332a2b', '#2a2f31', '#2f2f2a', '#30292f', '#2b302b', '#36332e'];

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
