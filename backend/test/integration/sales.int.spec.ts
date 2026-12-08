import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { EmployeeDto } from '../../src/modules/employees/application/employee-dto.js';
import type { UserDto } from '../../src/modules/identity/application/user-dto.js';
import type { ProductDto, StockMovementDto } from '../../src/modules/inventory/application/inventory-dtos.js';
import type { SaleDetailsDto, SaleSummaryDto } from '../../src/modules/sales/application/sale-dtos.js';
import type { Page } from '../../src/shared/application/pagination.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, type TestApp } from './support/test-app.js';

describe('vendas: baixa de estoque, comissão e cancelamento', () => {
  let app: TestApp;
  let admin: ApiClient;
  let sellerUser: ApiClient;
  let seller: EmployeeDto;
  let product: ProductDto;
  /** Segundo produto com bastante estoque, para vendas com mais de um item. */
  let otherProduct: ProductDto;
  let sale: SaleDetailsDto;

  beforeAll(async () => {
    app = await startTestApp();
    admin = await app.loginAsAdmin();
    sellerUser = await app.loginAsSeller();

    product = await createProduct('VENDA-TESTE-01', 5_000, 10);
    otherProduct = await createProduct('VENDA-TESTE-02', 1_999, 50);
  });

  afterAll(async () => {
    await app?.close();
  });

  async function createProduct(sku: string, priceCents: number, initialStock: number): Promise<ProductDto> {
    const response = await admin.post<ProductDto>('/products', {
      sku,
      name: `Produto ${sku}`,
      category: 'Teste',
      priceCents,
      costCents: Math.round(priceCents / 2),
      minStock: 0,
      initialStock,
    });
    if (response.status !== 201) throw new Error(`Não criou ${sku}: ${response.error?.message}`);
    return response.body;
  }

  const stockOf = async (id: string) => (await admin.get<ProductDto>(`/products/${id}`)).body.stockQuantity;

  describe('funcionários (vendedores)', () => {
    it('admin cadastra vendedor com taxa de comissão', async () => {
      const response = await admin.post<EmployeeDto>('/employees', {
        name: 'Vendedora de Teste',
        email: 'Vendedora@AutoParts.test',
        commissionRate: 10,
      });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ commissionRate: 10, email: 'vendedora@autoparts.test', active: true });
      seller = response.body;
    });

    it('usuário padrão vê a lista de vendedores, mas não cadastra (403)', async () => {
      const list = await sellerUser.get<Page<EmployeeDto>>('/employees?search=Vendedora de Teste');

      expect(list.body.items.map((e) => e.id)).toEqual([seller.id]);
      expect((await sellerUser.post('/employees', { name: 'Intruso', commissionRate: 50 })).status).toBe(403);
    });
  });

  describe('registro de venda', () => {
    it('calcula total e comissão no servidor e baixa o estoque', async () => {
      const response = await admin.post<SaleDetailsDto>('/sales', {
        employeeId: seller.id,
        customerName: 'Cliente de Teste',
        // `unitPriceCents` vindo do cliente é ignorado: o preço SEMPRE vem do banco.
        items: [
          { productId: product.id, quantity: 2, unitPriceCents: 1 },
          { productId: otherProduct.id, quantity: 1 },
        ],
      });

      expect(response.status).toBe(201);
      sale = response.body;

      const expectedTotal = 2 * 5_000 + 1_999;
      expect(sale).toMatchObject({
        status: 'COMPLETED',
        totalCents: expectedTotal,
        commissionRate: 10,
        commissionCents: Math.round(expectedTotal * 0.1),
        sellerName: 'Vendedora de Teste',
        itemsCount: 2,
      });
      expect(sale.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ productId: product.id, unitPriceCents: 5_000, subtotalCents: 10_000 }),
        ]),
      );
      expect(await stockOf(product.id)).toBe(8);
      expect(await stockOf(otherProduct.id)).toBe(49);
    });

    it('a baixa aparece no livro-razão como SALE, apontando para a venda', async () => {
      const history = await admin.get<Page<StockMovementDto>>(`/products/${product.id}/stock-movements`);

      expect(history.body.items[0]).toMatchObject({
        type: 'SALE',
        quantity: -2,
        balanceAfter: 8,
        referenceId: sale.id,
      });
    });

    it('a venda guarda a taxa vigente: mudar a comissão depois não altera o histórico', async () => {
      await admin.put(`/employees/${seller.id}`, { commissionRate: 20 });

      const detail = await admin.get<SaleDetailsDto>(`/sales/${sale.id}`);

      expect(detail.body.commissionRate).toBe(10);
      expect(detail.body.commissionCents).toBe(sale.commissionCents);
    });

    it('tudo ou nada: se UM item não tem estoque, nenhum item é baixado (422)', async () => {
      const response = await admin.post('/sales', {
        employeeId: seller.id,
        items: [
          { productId: otherProduct.id, quantity: 1 },
          { productId: product.id, quantity: 999 },
        ],
      });

      expect(response.status).toBe(422);
      expect(response.error?.details).toEqual({ problems: [expect.stringContaining('disponível 8')] });
      expect(await stockOf(product.id)).toBe(8);
      expect(await stockOf(otherProduct.id)).toBe(49);
    });

    it('recusa o mesmo produto repetido em dois itens (400)', async () => {
      const response = await admin.post('/sales', {
        employeeId: seller.id,
        items: [
          { productId: product.id, quantity: 1 },
          { productId: product.id, quantity: 1 },
        ],
      });

      expect(response.status).toBe(400);
    });

    it('recusa venda sem itens (400)', async () => {
      expect((await admin.post('/sales', { employeeId: seller.id, items: [] })).status).toBe(400);
    });

    it('recusa produto inativo (422)', async () => {
      const inactive = await createProduct('VENDA-INATIVO', 1_000, 5);
      await admin.put(`/products/${inactive.id}`, { active: false });

      const response = await admin.post('/sales', {
        employeeId: seller.id,
        items: [{ productId: inactive.id, quantity: 1 }],
      });

      expect(response.status).toBe(422);
      expect(await stockOf(inactive.id)).toBe(5);
    });
  });

  describe('cancelamento (somente admin)', () => {
    it('exige um motivo (400)', async () => {
      expect((await admin.post(`/sales/${sale.id}/cancel`, { reason: '' })).status).toBe(400);
    });

    it('cancela, registra quem/por quê e devolve o estoque', async () => {
      const response = await admin.post<SaleDetailsDto>(`/sales/${sale.id}/cancel`, {
        reason: 'Cliente desistiu',
      });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ status: 'CANCELLED', cancelReason: 'Cliente desistiu' });
      expect(response.body.cancelledAt).not.toBeNull();
      expect(await stockOf(product.id)).toBe(10);
      expect(await stockOf(otherProduct.id)).toBe(50);

      const history = await admin.get<Page<StockMovementDto>>(`/products/${product.id}/stock-movements`);
      expect(history.body.items[0]).toMatchObject({ type: 'SALE_CANCEL', quantity: 2, referenceId: sale.id });
    });

    it('não cancela duas vezes (422) — o estoque não é devolvido em dobro', async () => {
      const response = await admin.post(`/sales/${sale.id}/cancel`, { reason: 'De novo' });

      expect(response.status).toBe(422);
      expect(await stockOf(product.id)).toBe(10);
    });

    it('filtra a lista por status e vendedor', async () => {
      const response = await admin.get<Page<SaleSummaryDto>>(
        `/sales?status=CANCELLED&employeeId=${seller.id}`,
      );

      expect(response.body.items.map((s) => s.id)).toEqual([sale.id]);
    });
  });

  describe('usuário padrão', () => {
    let sellerProfile: UserDto;
    let sellerSale: SaleDetailsDto;

    beforeAll(async () => {
      sellerProfile = (await sellerUser.get<UserDto>('/auth/me')).body;
    });

    it('registra venda em seu nome', async () => {
      const response = await sellerUser.post<SaleDetailsDto>('/sales', {
        employeeId: seller.id,
        items: [{ productId: product.id, quantity: 1 }],
      });

      expect(response.status).toBe(201);
      expect(response.body.createdBy).toBe(sellerProfile.id);
      sellerSale = response.body;
    });

    it('só enxerga as próprias vendas', async () => {
      const response = await sellerUser.get<Page<SaleSummaryDto>>('/sales?pageSize=100');

      expect(response.body.items.length).toBeGreaterThan(0);
      expect(response.body.items.every((s) => s.createdBy === sellerProfile.id)).toBe(true);
    });

    it('venda de outro usuário responde 404 (não revela que existe)', async () => {
      expect((await sellerUser.get(`/sales/${sale.id}`)).status).toBe(404);
    });

    it('não cancela venda, nem a própria (403)', async () => {
      const response = await sellerUser.post(`/sales/${sellerSale.id}/cancel`, { reason: 'Quero cancelar' });

      expect(response.status).toBe(403);
    });
  });

  describe('vendedor inativo', () => {
    it('não pode receber vendas (422)', async () => {
      const inactiveSeller = await admin.post<EmployeeDto>('/employees', { name: 'Ex-vendedor', commissionRate: 5 });
      await admin.put(`/employees/${inactiveSeller.body.id}`, { active: false });

      const response = await admin.post('/sales', {
        employeeId: inactiveSeller.body.id,
        items: [{ productId: otherProduct.id, quantity: 1 }],
      });

      expect(response.status).toBe(422);
    });
  });

  describe('pedidos simultâneos', () => {
    /*
     * 6 pedidos ao mesmo tempo disputando 3 unidades: exatamente 3 vendem e o saldo termina em 0.
     * Observação: o PGlite tem uma única conexão e executa as transações em fila, então aqui
     * validamos a REGRA (nunca vender sem saldo, nunca ficar negativo). A disputa real de locks
     * do `SELECT ... FOR UPDATE` entre conexões só acontece num PostgreSQL com pool.
     */
    it('nunca vende mais do que o estoque disponível', async () => {
      const scarce = await createProduct('VENDA-ULTIMAS', 10_000, 3);

      const responses = await Promise.all(
        Array.from({ length: 6 }, () =>
          admin.post('/sales', { employeeId: seller.id, items: [{ productId: scarce.id, quantity: 1 }] }),
        ),
      );
      const statuses = responses.map((r) => r.status).sort();

      expect(statuses).toEqual([201, 201, 201, 422, 422, 422]);
      expect(await stockOf(scarce.id)).toBe(0);
    });
  });
});
