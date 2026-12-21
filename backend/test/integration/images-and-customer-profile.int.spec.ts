import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CustomerProfileDto } from '../../src/modules/identity/application/use-cases/customer-profile.js';
import type { CatalogProductDto } from '../../src/modules/inventory/application/use-cases/browse-catalog.js';
import type { ProductDto } from '../../src/modules/inventory/application/inventory-dtos.js';
import type { CustomerSummaryDto } from '../../src/modules/sales/application/use-cases/customer-orders.js';
import type { Page } from '../../src/shared/application/pagination.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, type TestApp } from './support/test-app.js';

/** PNG 1x1 válido (cabeçalho real). */
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const MB = 1024 * 1024;
/** PNG com o cabeçalho real, completado com zeros até o tamanho pedido. */
const pngOfSize = (bytes: number) => Buffer.concat([TINY_PNG, Buffer.alloc(bytes - TINY_PNG.length)]);

describe('imagens de produto e perfil do cliente', () => {
  let app: TestApp;
  let admin: ApiClient;
  let seller: ApiClient;
  let customer: ApiClient;
  let product: ProductDto;

  beforeAll(async () => {
    app = await startTestApp();
    admin = await app.loginAsAdmin();
    seller = await app.loginAsSeller();
    customer = await app.loginAsCustomer();
    product = (
      await admin.post<ProductDto>('/products', {
        sku: 'IMG-TESTE-01',
        name: 'Produto com Foto',
        category: 'Teste',
        priceCents: 10_000,
        costCents: 5_000,
        minStock: 0,
        initialStock: 10,
      })
    ).body;
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('imagem do produto', () => {
    it('somente o admin envia a imagem; ela ganha uma versão no cadastro e na vitrine', async () => {
      expect((await seller.sendBinary('PUT', `/products/${product.id}/image`, TINY_PNG, 'image/png')).status).toBe(403);

      const upload = await admin.sendBinary<ProductDto>('PUT', `/products/${product.id}/image`, TINY_PNG, 'image/png');
      expect(upload.status).toBe(200);
      expect(upload.body.imageVersion).toEqual(expect.any(Number));

      const catalog = await customer.get<Page<CatalogProductDto>>('/store/products?search=IMG-TESTE');
      expect(catalog.body.items[0]!.imageVersion).toBe(upload.body.imageVersion);
    });

    it('a equipe e o cliente baixam a imagem', async () => {
      const staff = await seller.getBinary(`/products/${product.id}/image`);
      const store = await customer.getBinary(`/store/products/${product.id}/image`);

      expect(staff.status).toBe(200);
      expect(store.contentType).toBe('image/png');
      expect(store.data.equals(TINY_PNG)).toBe(true);
    });

    it('SVG é recusado (pode carregar script) — 400', async () => {
      const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
      expect((await admin.sendBinary('PUT', `/products/${product.id}/image`, svg, 'image/svg+xml')).status).toBe(400);
    });

    it('aceita uma imagem do tamanho exato do limite e recusa 1 byte a mais, dizendo o máximo (413)', async () => {
      const url = `/products/${product.id}/image`;
      expect((await admin.sendBinary('PUT', url, pngOfSize(2 * MB), 'image/png')).status).toBe(200);

      const tooLarge = await admin.sendBinary('PUT', url, pngOfSize(2 * MB + 1), 'image/png');
      expect(tooLarge.status).toBe(413);
      expect(tooLarge.error?.code).toBe('PAYLOAD_TOO_LARGE');
      expect(tooLarge.error?.message).toContain('2 MB');
    });

    it('produto desativado some da vitrine, inclusive a imagem (404)', async () => {
      await admin.put(`/products/${product.id}`, { active: false });

      expect((await customer.getBinary(`/store/products/${product.id}/image`)).status).toBe(404);
      expect((await admin.getBinary(`/products/${product.id}/image`)).status).toBe(200);

      await admin.put(`/products/${product.id}`, { active: true });
    });

    it('admin remove a imagem', async () => {
      const removed = await admin.delete<ProductDto>(`/products/${product.id}/image`);
      expect(removed.body.imageVersion).toBeNull();
    });
  });

  describe('perfil do cliente', () => {
    it('o cliente vê e edita o próprio nome e telefone', async () => {
      const before = (await customer.get<CustomerProfileDto>('/store/profile')).body;
      expect(before).toMatchObject({ phone: null, avatarVersion: null });

      const updated = await customer.patch<CustomerProfileDto>('/store/profile', {
        name: 'Cliente Renomeado',
        phone: '(31) 99999-0000',
      });
      expect(updated.body).toMatchObject({ name: 'Cliente Renomeado', phone: '(31) 99999-0000' });

      expect((await customer.patch('/store/profile', { phone: 'abc' })).status).toBe(400);
    });

    it('envia, baixa e remove a própria foto', async () => {
      const upload = await customer.sendBinary<CustomerProfileDto>('PUT', '/store/profile/avatar', TINY_PNG, 'image/png');
      expect(upload.body.avatarVersion).toEqual(expect.any(Number));

      const image = await customer.getBinary('/store/profile/avatar');
      expect(image.data.equals(TINY_PNG)).toBe(true);

      const removed = await customer.delete<CustomerProfileDto>('/store/profile/avatar');
      expect(removed.body.avatarVersion).toBeNull();
    });

    it('foto acima de 1 MB é recusada com o limite na mensagem (413)', async () => {
      const response = await customer.sendBinary('PUT', '/store/profile/avatar', pngOfSize(MB + 1), 'image/png');
      expect(response.status).toBe(413);
      expect(response.error?.message).toContain('1 MB');
    });

    it('resumo de compras soma só os pedidos concluídos do próprio cliente', async () => {
      const before = (await customer.get<CustomerSummaryDto>('/store/orders/summary')).body;

      await customer.post('/store/orders', { items: [{ productId: product.id, quantity: 2 }] });

      const after = (await customer.get<CustomerSummaryDto>('/store/orders/summary')).body;
      expect(after.ordersCount).toBe(before.ordersCount + 1);
      expect(after.totalSpentCents).toBe(before.totalSpentCents + 20_000);
      expect(after.lastOrderAt).not.toBeNull();
    });

    it('perfil de cliente é só do cliente (equipe recebe 403)', async () => {
      expect((await seller.get('/store/profile')).status).toBe(403);
      expect((await admin.get('/store/orders/summary')).status).toBe(403);
    });
  });
});
