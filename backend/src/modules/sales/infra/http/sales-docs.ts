import { z } from 'zod';
import { STAFF_ROLES } from '../../../../shared/domain/auth.js';
import { cents, dateTime, pageOf, type ModuleDocs } from '../../../../shared/infra/http/api-docs/route-docs.js';
import { idParamSchema, pageQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { OrderDetailsDto, OrderSummaryDto, SaleDetailsDto, SaleSummaryDto } from '../../application/sale-dtos.js';
import type { CustomerSummaryDto } from '../../application/use-cases/customer-orders.js';
import { SALE_CHANNELS, type SaleItem } from '../../domain/sale.js';
import { cancelSaleSchema, createSaleSchema, listSalesQuerySchema } from './sales-routes.js';
import { placeOrderHeadersSchema, placeOrderSchema } from './store-orders-routes.js';

const channel = z.enum(SALE_CHANNELS).describe('STORE = balcão; ONLINE = loja online.');
const status = z.enum(['COMPLETED', 'CANCELLED']);

const saleItem = z
  .strictObject({
    productId: z.uuid(),
    sku: z.string(),
    productName: z.string(),
    quantity: z.number().int(),
    unitPriceCents: cents,
    subtotalCents: cents,
  })
  .meta({ id: 'SaleItem' }) satisfies z.ZodType<SaleItem>;

const saleSummary = z
  .strictObject({
    id: z.uuid(),
    channel,
    employeeId: z.uuid().nullable().describe('null nas vendas online.'),
    sellerName: z.string().nullable(),
    createdBy: z.uuid(),
    customerId: z.uuid().nullable(),
    customerName: z.string().nullable(),
    status,
    totalCents: cents,
    commissionCents: cents,
    itemsCount: z.number().int(),
    createdAt: dateTime,
  })
  .meta({ id: 'SaleSummary' }) satisfies z.ZodType<SaleSummaryDto>;

const saleDetails = z
  .strictObject({
    ...saleSummary.shape,
    commissionRate: z.number().describe('Taxa do vendedor no momento da venda, em porcentagem.'),
    items: z.array(saleItem),
    cancelledAt: dateTime.nullable(),
    cancelledBy: z.uuid().nullable(),
    cancelReason: z.string().nullable(),
  })
  .meta({ id: 'SaleDetails' }) satisfies z.ZodType<SaleDetailsDto>;

const orderSummary = z
  .strictObject({
    id: z.uuid(),
    channel,
    status,
    totalCents: cents,
    itemsCount: z.number().int(),
    createdAt: dateTime,
  })
  .meta({ id: 'OrderSummary' }) satisfies z.ZodType<OrderSummaryDto>;

const orderDetails = z
  .strictObject({ ...orderSummary.shape, items: z.array(saleItem), cancelledAt: dateTime.nullable() })
  .meta({ id: 'OrderDetails' }) satisfies z.ZodType<OrderDetailsDto>;

const customerSummary = z
  .strictObject({
    ordersCount: z.number().int(),
    totalSpentCents: cents,
    averageTicketCents: cents,
    lastOrderAt: dateTime.nullable(),
  })
  .meta({ id: 'CustomerSummary' }) satisfies z.ZodType<CustomerSummaryDto>;

export const salesDocs: ModuleDocs = {
  tag: 'Vendas',
  description: 'Vendas do balcão e online, do ponto de vista da equipe. O vendedor só vê as próprias.',
  routes: [
    { method: 'get', path: '/', summary: 'Lista vendas', access: STAFF_ROLES, query: listSalesQuerySchema, response: pageOf(saleSummary) },
    {
      method: 'post',
      path: '/',
      summary: 'Registra uma venda no balcão',
      description:
        'Preço e comissão vêm do banco. É tudo ou nada: se um item não tem estoque, nada é gravado e `details.problems` lista todos os problemas. `employeeId` é obrigatório só para o admin.',
      access: STAFF_ROLES,
      body: createSaleSchema,
      status: 201,
      response: saleDetails,
      errors: [422],
    },
    { method: 'get', path: '/{id}', summary: 'Detalhe da venda', access: STAFF_ROLES, params: idParamSchema, response: saleDetails },
    {
      method: 'post',
      path: '/{id}/cancel',
      summary: 'Cancela a venda e devolve o estoque',
      access: ['ADMIN'],
      params: idParamSchema,
      body: cancelSaleSchema,
      response: saleDetails,
      errors: [422],
    },
  ],
};

export const storeOrdersDocs: ModuleDocs = {
  tag: 'Loja: pedidos',
  description: 'Compras do próprio cliente, feitas online ou no balcão.',
  routes: [
    { method: 'get', path: '/', summary: 'Meus pedidos', access: ['CUSTOMER'], query: pageQuerySchema, response: pageOf(orderSummary) },
    {
      method: 'post',
      path: '/',
      summary: 'Finaliza a compra',
      description:
        'Preço e estoque são conferidos na hora. Se um item não tem estoque, nada é gravado (422). Com `Idempotency-Key`, repetir a chamada devolve o mesmo pedido; a mesma chave com outros itens é recusada (409).',
      access: ['CUSTOMER'],
      headers: placeOrderHeadersSchema,
      body: placeOrderSchema,
      status: 201,
      response: orderDetails,
      errors: [409, 422],
    },
    { method: 'get', path: '/summary', summary: 'Resumo das minhas compras', access: ['CUSTOMER'], response: customerSummary },
    { method: 'get', path: '/{id}', summary: 'Detalhe do pedido', access: ['CUSTOMER'], params: idParamSchema, response: orderDetails },
  ],
};
