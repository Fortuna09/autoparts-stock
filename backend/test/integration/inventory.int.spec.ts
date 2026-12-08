import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ProductDto, StockMovementDto } from '../../src/modules/inventory/application/inventory-dtos.js';
import type { RegisterStockMovementOutput } from '../../src/modules/inventory/application/use-cases/register-stock-movement.js';
import type { Page } from '../../src/shared/application/pagination.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, type TestApp } from './support/test-app.js';

describe('estoque: produtos e movimentações', () => {
  let app: TestApp;
  let admin: ApiClient;
  let sellerUser: ApiClient;
  /** Produto criado pelo próprio teste: saldo conhecido, sem depender dos números do seed. */
  let product: ProductDto;

  beforeAll(async () => {
    app = await startTestApp();
    admin = await app.loginAsAdmin();
    sellerUser = await app.loginAsSeller();
  });

  afterAll(async () => {
    await app?.close();
  });

  const stockOf = async (id: string) => (await admin.get<ProductDto>(`/products/${id}`)).body.stockQuantity;

  describe('cadastro de produtos (admin)', () => {
    it('cria produto, normaliza o SKU e registra o estoque inicial como entrada', async () => {
      const response = await admin.post<ProductDto>('/products', {
        sku: ' turbo-kit-01 ',
        name: 'Kit Turbo de Teste',
        category: 'Performance',
        brand: 'Marca Teste',
        priceCents: 150_000,
        costCents: 90_000,
        minStock: 2,
        initialStock: 10,
      });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ sku: 'TURBO-KIT-01', stockQuantity: 10, costCents: 90_000 });
      product = response.body;

      const history = await admin.get<Page<StockMovementDto>>(`/products/${product.id}/stock-movements`);
      expect(history.body.items).toEqual([
        expect.objectContaining({ type: 'IN', quantity: 10, balanceAfter: 10, reason: 'Estoque inicial' }),
      ]);
    });

    it('recusa SKU duplicado, mesmo com outra caixa (409)', async () => {
      const response = await admin.post('/products', {
        sku: 'Turbo-Kit-01',
        name: 'Outro produto',
        category: 'Performance',
        priceCents: 1_000,
        costCents: 500,
        minStock: 0,
      });

      expect(response.status).toBe(409);
    });

    it('dinheiro só entra em centavos inteiros (400 para 10.5)', async () => {
      const response = await admin.post('/products', {
        sku: 'PRECO-QUEBRADO',
        name: 'Preço quebrado',
        category: 'Teste',
        priceCents: 10.5,
        costCents: 5,
        minStock: 0,
      });

      expect(response.status).toBe(400);
      expect(response.error?.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ path: 'priceCents' })]),
      );
    });

    it('PUT altera dados cadastrais mas ignora stockQuantity (saldo só muda por movimentação)', async () => {
      const response = await admin.put<ProductDto>(`/products/${product.id}`, {
        priceCents: 160_000,
        stockQuantity: 999,
      });

      expect(response.status).toBe(200);
      expect(response.body.priceCents).toBe(160_000);
      expect(response.body.stockQuantity).toBe(10);
    });
  });

  describe('movimentações de estoque', () => {
    it('entrada soma ao saldo e devolve o saldo resultante', async () => {
      const response = await admin.post<RegisterStockMovementOutput>(`/products/${product.id}/stock-movements`, {
        type: 'IN',
        quantity: 5,
        reason: 'NF 1234',
      });

      expect(response.status).toBe(201);
      expect(response.body.product.stockQuantity).toBe(15);
      expect(response.body.movement).toMatchObject({ type: 'IN', quantity: 5, balanceAfter: 15 });
    });

    it('saída maior que o saldo é recusada e não altera nada (422)', async () => {
      const response = await admin.post(`/products/${product.id}/stock-movements`, {
        type: 'OUT',
        quantity: 16,
        reason: 'Avaria',
      });

      expect(response.status).toBe(422);
      expect(await stockOf(product.id)).toBe(15);
    });

    it('saída válida entra no livro-razão com quantidade negativa', async () => {
      const response = await admin.post<RegisterStockMovementOutput>(`/products/${product.id}/stock-movements`, {
        type: 'OUT',
        quantity: 3,
        reason: 'Avaria no transporte',
      });

      expect(response.body.movement).toMatchObject({ type: 'OUT', quantity: -3, balanceAfter: 12 });
    });

    it('o histórico vem do mais recente para o mais antigo', async () => {
      const history = await admin.get<Page<StockMovementDto>>(`/products/${product.id}/stock-movements`);

      expect(history.body.items.map((m) => [m.type, m.balanceAfter])).toEqual([
        ['OUT', 12],
        ['IN', 15],
        ['IN', 10],
      ]);
    });
  });

  describe('consultas e filtros', () => {
    it('busca por nome, SKU ou marca', async () => {
      const response = await admin.get<Page<ProductDto>>('/products?search=turbo-kit');

      expect(response.body.items.map((p) => p.id)).toEqual([product.id]);
    });

    it('filtro de estoque baixo só traz produtos abaixo do mínimo', async () => {
      const response = await admin.get<Page<ProductDto>>('/products?lowStock=true&pageSize=100');

      expect(response.status).toBe(200);
      // O seed deixa alguns produtos abaixo do mínimo de propósito; sem isso o `every` passaria vazio.
      expect(response.body.items.length).toBeGreaterThan(0);
      expect(response.body.items.every((p) => p.lowStock && p.stockQuantity <= p.minStock)).toBe(true);
    });

    it('lista as categorias existentes', async () => {
      const response = await admin.get<string[]>('/products/categories');

      expect(response.body).toEqual(expect.arrayContaining(['Rodas', 'Suspensão', 'Performance']));
    });

    it('produto inativo some da lista padrão, mas aparece com includeInactive', async () => {
      await admin.put(`/products/${product.id}`, { active: false });

      const defaultList = await admin.get<Page<ProductDto>>('/products?search=turbo-kit');
      const withInactive = await admin.get<Page<ProductDto>>('/products?search=turbo-kit&includeInactive=true');

      expect(defaultList.body.total).toBe(0);
      expect(withInactive.body.total).toBe(1);
    });

    it('id inexistente = 404 e id malformado = 400', async () => {
      expect((await admin.get('/products/00000000-0000-4000-8000-000000000000')).status).toBe(404);
      expect((await admin.get('/products/nao-e-uuid')).status).toBe(400);
    });
  });

  describe('permissões do usuário padrão', () => {
    it('consulta produtos, mas nunca vê o custo', async () => {
      const response = await sellerUser.get<Page<ProductDto>>('/products?pageSize=100');

      expect(response.status).toBe(200);
      expect(response.body.items.length).toBeGreaterThan(0);
      expect(response.body.items.every((p) => !('costCents' in p))).toBe(true);
    });

    it('não cadastra, não edita e não movimenta estoque (403)', async () => {
      expect((await sellerUser.post('/products', {})).status).toBe(403);
      expect((await sellerUser.put(`/products/${product.id}`, { priceCents: 1 })).status).toBe(403);
      expect((await sellerUser.get(`/products/${product.id}/stock-movements`)).status).toBe(403);
      expect(
        (await sellerUser.post(`/products/${product.id}/stock-movements`, { type: 'IN', quantity: 1, reason: 'x' }))
          .status,
      ).toBe(403);
    });
  });
});
