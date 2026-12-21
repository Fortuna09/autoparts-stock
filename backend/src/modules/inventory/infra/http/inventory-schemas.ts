import { z } from 'zod';
import { pageQuerySchema } from '../../../../shared/infra/http/schemas.js';

const cents = z.number().int('Valor deve estar em centavos (inteiro).').min(0).max(100_000_000).describe('Valor em centavos (inteiro).');
const optionalText = (max: number) => z.string().trim().max(max).nullish();
/** Modelos de carro em que a peça serve (slugs); lista vazia = peça genérica. */
const vehicleSlugs = z.array(z.string().trim().toLowerCase().min(2).max(40)).max(30).describe('Modelos de carro em que serve; vazio = universal.');
/** Filtro por modelo de carro: slug ("gol") ou "generic" para as universais. */
const vehicleFilter = z.string().trim().toLowerCase().max(40).optional().describe('Modelo do carro (ex.: `gol`) ou `generic` para as peças universais.');

export const createProductSchema = z.object({
  sku: z.string().trim().min(3).max(40),
  name: z.string().trim().min(2).max(160),
  description: optionalText(2000),
  category: z.string().trim().min(2).max(80),
  brand: optionalText(80),
  priceCents: cents,
  costCents: cents,
  minStock: z.number().int().min(0),
  initialStock: z.number().int().min(0).default(0),
  vehicleSlugs: vehicleSlugs.default([]),
});

export const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  description: optionalText(2000),
  category: z.string().trim().min(2).max(80).optional(),
  brand: optionalText(80),
  priceCents: cents.optional(),
  costCents: cents.optional(),
  minStock: z.number().int().min(0).optional(),
  active: z.boolean().optional(),
  vehicleSlugs: vehicleSlugs.optional(),
});

export const stockMovementSchema = z.object({
  type: z.enum(['IN', 'OUT']),
  quantity: z.number().int().min(1, 'Quantidade deve ser maior que zero.').max(100_000),
  reason: z.string().trim().min(3, 'Informe o motivo da movimentação.').max(255),
});

export const listProductsQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional().describe('Nome, SKU, marca ou modelo do carro.'),
  category: z.string().trim().max(80).optional(),
  lowStock: z.stringbool().optional().describe('`true` = só os que estão no estoque mínimo ou abaixo.'),
  includeInactive: z.stringbool().optional().describe('`true` = inclui os desativados.'),
  vehicle: vehicleFilter,
});

/** Vitrine da loja online (pública). */
export const catalogQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional().describe('Nome, SKU, marca ou modelo do carro.'),
  category: z.string().trim().max(80).optional(),
  vehicle: vehicleFilter,
});
