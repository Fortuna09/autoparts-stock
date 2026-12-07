import type { CreateEmployeeProps } from '../modules/employees/domain/employee.js';
import type { CreateProductProps } from '../modules/inventory/domain/product.js';

/** Funcionários simulados — usados para estudar comissão por vendedor. */
export const SEED_EMPLOYEES: Array<CreateEmployeeProps & { salesWeight: number }> = [
  { name: 'Carlos Mendes', email: 'carlos.mendes@autoparts.local', commissionRate: 5, hiredAt: '2022-03-14', salesWeight: 5 },
  { name: 'Ana Souza', email: 'ana.souza@autoparts.local', commissionRate: 6, hiredAt: '2021-08-02', salesWeight: 6 },
  { name: 'Bruno Lima', email: 'bruno.lima@autoparts.local', commissionRate: 4.5, hiredAt: '2023-01-09', salesWeight: 3 },
  { name: 'Juliana Rocha', email: 'juliana.rocha@autoparts.local', commissionRate: 5.5, hiredAt: '2022-11-21', salesWeight: 4 },
  { name: 'Rafael Torres', email: 'rafael.torres@autoparts.local', commissionRate: 3, hiredAt: '2025-06-01', salesWeight: 2 },
];

/** Catálogo de peças de customização (marcas fictícias). Valores em centavos. */
export const SEED_PRODUCTS: CreateProductProps[] = [
  { sku: 'RODA-ARO18-BK', name: 'Jogo de Rodas Liga Leve Aro 18 Black Piano', category: 'Rodas', brand: 'Vortex Wheels', priceCents: 489_900, costCents: 320_000, minStock: 2, initialStock: 14 },
  { sku: 'RODA-ARO17-GR', name: 'Jogo de Rodas Aro 17 Grafite Fosco', category: 'Rodas', brand: 'Vortex Wheels', priceCents: 389_900, costCents: 250_000, minStock: 2, initialStock: 12 },
  { sku: 'SUSP-ROSCA-UNI', name: 'Kit Suspensão de Rosca Universal', category: 'Suspensão', brand: 'ApexRide', priceCents: 239_000, costCents: 155_000, minStock: 3, initialStock: 22 },
  { sku: 'SUSP-COIL-SPT', name: 'Coilover Esportivo Ajustável', category: 'Suspensão', brand: 'ApexRide', priceCents: 699_000, costCents: 470_000, minStock: 2, initialStock: 10 },
  { sku: 'ESC-PONT-INOX', name: 'Ponteira de Escape Inox Dupla', category: 'Escapamento', brand: 'NitroLine', priceCents: 38_990, costCents: 19_000, minStock: 5, initialStock: 55 },
  { sku: 'ESC-ABAF-ESP', name: 'Abafador Esportivo Cromado', category: 'Escapamento', brand: 'NitroLine', priceCents: 74_900, costCents: 41_000, minStock: 4, initialStock: 28 },
  { sku: 'PERF-FILTRO-CON', name: 'Filtro de Ar Cônico Esportivo', category: 'Performance', brand: 'NitroLine', priceCents: 21_990, costCents: 9_500, minStock: 8, initialStock: 60 },
  { sku: 'PERF-CHIP-ECU', name: 'Módulo de Potência Plug & Play', category: 'Performance', brand: 'StreetForge', priceCents: 129_000, costCents: 69_000, minStock: 3, initialStock: 20 },
  { sku: 'ILUM-LED-H7', name: 'Kit Lâmpadas LED H7 6000K', category: 'Iluminação', brand: 'LumiCar', priceCents: 28_990, costCents: 12_000, minStock: 10, initialStock: 80 },
  { sku: 'ILUM-UNDER-RGB', name: 'Fita LED RGB Underglow com Controle', category: 'Iluminação', brand: 'LumiCar', priceCents: 45_900, costCents: 21_000, minStock: 5, initialStock: 35 },
  { sku: 'AERO-SPOILER-UNI', name: 'Spoiler Traseiro Universal em Fibra', category: 'Aerodinâmica', brand: 'StreetForge', priceCents: 89_900, costCents: 48_000, minStock: 3, initialStock: 16 },
  { sku: 'AERO-LIP-FRONT', name: 'Lip Frontal Universal Black', category: 'Aerodinâmica', brand: 'StreetForge', priceCents: 34_990, costCents: 16_000, minStock: 4, initialStock: 30 },
  { sku: 'INT-VOLANTE-350', name: 'Volante Esportivo Camurça 350mm', category: 'Interior', brand: 'ApexRide', priceCents: 64_900, costCents: 33_000, minStock: 3, initialStock: 20 },
  { sku: 'INT-BANCO-CONCHA', name: 'Banco Concha Reclinável', category: 'Interior', brand: 'ApexRide', priceCents: 219_900, costCents: 135_000, minStock: 2, initialStock: 9 },
  { sku: 'INT-MANOPLA-ALU', name: 'Manopla de Câmbio em Alumínio', category: 'Interior', brand: 'StreetForge', priceCents: 12_990, costCents: 4_500, minStock: 6, initialStock: 45 },
  { sku: 'FREIO-DISCO-RAN', name: 'Par de Discos de Freio Ranhurados', category: 'Freios', brand: 'NitroLine', priceCents: 89_900, costCents: 52_000, minStock: 3, initialStock: 18 },
  { sku: 'FREIO-PINCA-KIT', name: 'Kit Pintura de Pinça de Freio', category: 'Freios', brand: 'LumiCar', priceCents: 15_990, costCents: 6_000, minStock: 5, initialStock: 30 },
  { sku: 'VIS-PELICULA-G5', name: 'Película Fumê G5 (rolo 3m)', category: 'Visual', brand: 'LumiCar', priceCents: 19_900, costCents: 8_000, minStock: 6, initialStock: 40 },
  { sku: 'VIS-ADESIVO-RACE', name: 'Kit Adesivos Racing Stripes', category: 'Visual', brand: 'StreetForge', priceCents: 14_990, costCents: 4_000, minStock: 5, initialStock: 36 },
];

export const SEED_CUSTOMERS = [
  'Lucas Ferreira', 'Mariana Alves', 'Pedro Henrique', 'Gabriela Martins', 'Thiago Ribeiro',
  'Fernanda Costa', 'Diego Santos', 'Camila Oliveira', 'Rodrigo Nunes', 'Patrícia Gomes',
];
