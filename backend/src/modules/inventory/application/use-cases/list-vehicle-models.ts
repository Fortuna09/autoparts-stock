import type { VehicleModelRepository } from '../../domain/vehicle-model.js';

export interface VehicleModelDto {
  slug: string;
  make: string;
  name: string;
  generation: string | null;
  /** Peças ativas específicas deste modelo. */
  productCount: number;
}

export interface VehicleListDto {
  models: VehicleModelDto[];
  /** Peças ativas genéricas (sem modelo específico: servem em qualquer carro). */
  genericCount: number;
  /** Todas as peças ativas (a que serve em vários modelos conta uma vez). */
  totalCount: number;
}

/** "Escolha seu carro": modelos do catálogo com a contagem de peças de cada um. */
export class ListVehicleModelsUseCase {
  constructor(private readonly vehicles: VehicleModelRepository) {}

  execute(): Promise<VehicleListDto> {
    return this.vehicles.listWithProductCounts();
  }
}
