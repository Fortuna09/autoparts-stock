import { z } from 'zod';
import { STAFF_ROLES } from '../../../../shared/domain/auth.js';
import { cents, dateTime, IMAGE, imageVersion, pageOf, type ModuleDocs } from '../../../../shared/infra/http/api-docs/route-docs.js';
import { idParamSchema, pageQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { ProductDto, StockMovementDto } from '../../application/inventory-dtos.js';
import type { CatalogProductDto } from '../../application/use-cases/browse-catalog.js';
import type { VehicleListDto } from '../../application/use-cases/list-vehicle-models.js';
import type { RegisterStockMovementOutput } from '../../application/use-cases/register-stock-movement.js';
import { STOCK_MOVEMENT_TYPES } from '../../domain/stock-movement.js';
import {
  catalogQuerySchema,
  createProductSchema,
  listProductsQuerySchema,
  stockMovementSchema,
  updateProductSchema,
} from './inventory-schemas.js';

const vehicleSlugs = z.array(z.string()).describe('Modelos de carro em que serve; vazio = universal.');

const product = z
  .strictObject({
    id: z.uuid(),
    sku: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    category: z.string(),
    brand: z.string().nullable(),
    priceCents: cents,
    costCents: cents.optional().describe('Custo em centavos. Só aparece para o admin.'),
    stockQuantity: z.number().int(),
    minStock: z.number().int(),
    lowStock: z.boolean(),
    active: z.boolean(),
    imageVersion,
    vehicleSlugs,
    createdAt: dateTime,
    updatedAt: dateTime,
  })
  .meta({ id: 'Product' }) satisfies z.ZodType<ProductDto>;

const stockMovement = z
  .strictObject({
    id: z.uuid(),
    productId: z.uuid(),
    type: z.enum(STOCK_MOVEMENT_TYPES),
    quantity: z.number().int().describe('Positivo = entrada; negativo = saída.'),
    balanceAfter: z.number().int().describe('Saldo do produto depois desta movimentação.'),
    reason: z.string().nullable(),
    referenceId: z.uuid().nullable().describe('Venda que gerou a movimentação, quando houver.'),
    userId: z.uuid().nullable(),
    createdAt: dateTime,
  })
  .meta({ id: 'StockMovement' }) satisfies z.ZodType<StockMovementDto>;

const catalogProduct = z
  .strictObject({
    id: z.uuid(),
    sku: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    category: z.string(),
    brand: z.string().nullable(),
    priceCents: cents,
    available: z.boolean(),
    maxQuantity: z.number().int().describe('Máximo por pedido; não revela o saldo exato.'),
    imageVersion,
    vehicleSlugs,
  })
  .meta({ id: 'CatalogProduct' }) satisfies z.ZodType<CatalogProductDto>;

const vehicleList = z
  .strictObject({
    models: z.array(
      z.strictObject({
        slug: z.string(),
        make: z.string(),
        name: z.string(),
        generation: z.string().nullable(),
        productCount: z.number().int(),
      }),
    ),
    genericCount: z.number().int().describe('Peças universais.'),
    totalCount: z.number().int().describe('Todas as peças ativas, cada uma contada uma vez.'),
  })
  .meta({ id: 'VehicleList' }) satisfies z.ZodType<VehicleListDto>;

const categories = z.array(z.string());

export const productsDocs: ModuleDocs = {
  tag: 'Produtos e estoque',
  description: 'Cadastro de produtos e movimentações. O vendedor só consulta.',
  routes: [
    {
      method: 'get',
      path: '/',
      summary: 'Lista produtos',
      access: STAFF_ROLES,
      query: listProductsQuerySchema,
      response: pageOf(product),
    },
    {
      method: 'post',
      path: '/',
      summary: 'Cadastra um produto',
      description: 'O estoque inicial vira a primeira movimentação de entrada.',
      access: ['ADMIN'],
      body: createProductSchema,
      status: 201,
      response: product,
      errors: [409],
    },
    { method: 'get', path: '/categories', summary: 'Lista as categorias', access: STAFF_ROLES, response: categories },
    { method: 'get', path: '/{id}', summary: 'Detalhe do produto', access: STAFF_ROLES, params: idParamSchema, response: product },
    {
      method: 'put',
      path: '/{id}',
      summary: 'Altera um produto',
      description: 'Não altera o estoque: o saldo só muda por movimentações.',
      access: ['ADMIN'],
      params: idParamSchema,
      body: updateProductSchema,
      response: product,
    },
    { method: 'get', path: '/{id}/image', summary: 'Foto do produto', access: STAFF_ROLES, params: idParamSchema, response: IMAGE },
    {
      method: 'put',
      path: '/{id}/image',
      summary: 'Envia a foto (até 2 MB)',
      access: ['ADMIN'],
      params: idParamSchema,
      body: IMAGE,
      response: product,
    },
    { method: 'delete', path: '/{id}/image', summary: 'Remove a foto', access: ['ADMIN'], params: idParamSchema, response: product },
    {
      method: 'get',
      path: '/{id}/stock-movements',
      summary: 'Histórico de movimentações',
      access: ['ADMIN'],
      params: idParamSchema,
      query: pageQuerySchema,
      response: pageOf(stockMovement),
    },
    {
      method: 'post',
      path: '/{id}/stock-movements',
      summary: 'Registra uma entrada ou saída',
      access: ['ADMIN'],
      params: idParamSchema,
      body: stockMovementSchema,
      status: 201,
      response: z.strictObject({ product, movement: stockMovement }) satisfies z.ZodType<RegisterStockMovementOutput>,
      errors: [422],
    },
  ],
};

export const catalogDocs: ModuleDocs = {
  tag: 'Loja: catálogo',
  description: 'Vitrine pública: sem custo e sem saldo exato.',
  routes: [
    {
      method: 'get',
      path: '/',
      summary: 'Lista os produtos da loja',
      access: 'PUBLIC',
      query: catalogQuerySchema,
      response: pageOf(catalogProduct),
    },
    { method: 'get', path: '/categories', summary: 'Lista as categorias', access: 'PUBLIC', response: categories },
    { method: 'get', path: '/{id}', summary: 'Detalhe do produto', access: 'PUBLIC', params: idParamSchema, response: catalogProduct },
    { method: 'get', path: '/{id}/image', summary: 'Foto do produto', access: 'PUBLIC', params: idParamSchema, response: IMAGE },
  ],
};

export const vehiclesDocs: ModuleDocs = {
  tag: 'Loja: carros',
  description: 'Modelos de carro do "Qual o seu carro?".',
  routes: [{ method: 'get', path: '/', summary: 'Lista os modelos com a contagem de peças', access: 'PUBLIC', response: vehicleList }],
};
