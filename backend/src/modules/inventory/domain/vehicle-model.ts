/** Modelo de carro do catálogo (dado de referência, criado pela migration 009). */
export interface VehicleModel {
  slug: string;
  make: string;
  name: string;
  /** Gerações/anos cobertos, só para exibição. */
  generation: string | null;
}

export interface VehicleModelWithCount extends VehicleModel {
  /** Peças ATIVAS específicas deste modelo. */
  productCount: number;
}

/** Valor do filtro `vehicle` que pede as peças universais (sem modelo específico). */
export const GENERIC_VEHICLE = 'generic';

export interface VehicleModelRepository {
  /** Modelos na ordem de exibição, com quantas peças ativas cada um tem, e quantas são genéricas. */
  listWithProductCounts(): Promise<{ models: VehicleModelWithCount[]; genericCount: number }>;
}
