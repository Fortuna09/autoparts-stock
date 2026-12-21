import type { CatalogProduct } from '../store.models';

/** Vitrine da página inicial, na ordem em que aparece. Para trocar os destaques, edite os SKUs. */
export const HIGHLIGHT_SKUS = ['FREIO-DISCO-RAN', 'PERF-FILTRO-CON', 'SUSP-ROSCA-UNI', 'RODA-ARO18-BK'];

/**
 * Escolhe os destaques: primeiro os SKUs da vitrine que estão disponíveis; se algum esgotou ou
 * saiu do catálogo, completa com um produto disponível de cada categoria que ainda não apareceu
 * (com foto primeiro).
 */
export function pickHighlights(products: CatalogProduct[], skus: string[], count: number): CatalogProduct[] {
  const available = products.filter((product) => product.available);
  const picked = skus.flatMap((sku) => available.find((product) => product.sku === sku) ?? []).slice(0, count);

  const byPhoto = [...available].sort((a, b) => Number(b.imageVersion !== null) - Number(a.imageVersion !== null));
  for (const product of byPhoto) {
    if (picked.length >= count) break;
    if (!picked.some((other) => other.category === product.category)) picked.push(product);
  }
  return picked;
}
