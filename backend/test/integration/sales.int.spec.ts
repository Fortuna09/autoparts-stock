import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { EmployeeDto } from '../../src/modules/employees/application/employee-dto.js';
import type { UserDto } from '../../src/modules/identity/application/user-dto.js';
import type { ProductDto, StockMovementDto } from '../../src/modules/inventory/application/inventory-dtos.js';
import type { SaleDetailsDto, SaleSummaryDto } from '../../src/modules/sales/application/sale-dtos.js';
import type { Page } from '../../src/shared/application/pagination.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, type TestApp } from './support/test-app.js';
import { HAS_REAL_LOCKS } from './support/test-database.js';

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
    it('admin cadastra vendedor com taxa de comissão e login próprio', async () => {
      const response = await admin.post<EmployeeDto>('/employees', {
        name: 'Vendedora de Teste',
        email: 'Vendedora@AutoParts.test',
        commissionRate: 10,
        password: 'Vendedora123',
      });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        commissionRate: 10,
        email: 'vendedora@autoparts.test',
        active: true,
        hasLogin: true,
      });
      seller = response.body;
    });

    it('login de vendedor exige e-mail (400) e não duplica e-mail de outro usuário (409)', async () => {
      const noEmail = await admin.post('/employees', { name: 'Sem Email', commissionRate: 5, password: 'Senha1234' });
      expect(noEmail.status).toBe(400);

      const duplicated = await admin.post('/employees', {
        name: 'Duplicado',
        email: 'vendedora@autoparts.test',
        commissionRate: 5,
        password: 'Senha1234',
      });
      expect(duplicated.status).toBe(409);
    });

    it('vendedores não são criados pela gestão de usuários', async () => {
      const response = await admin.post('/users', {
        name: 'Vendedor Solto',
        email: 'solto@autoparts.test',
        password: 'Senha1234',
        role: 'SELLER',
      });
      expect(response.status).toBe(400);
    });

    it('vendedor não vê dados dos colegas nem cadastra funcionários (403)', async () => {
      expect((await sellerUser.get('/employees')).status).toBe(403);
      expect((await sellerUser.get(`/employees/${seller.id}`)).status).toBe(403);
      expect((await sellerUser.get(`/employees/${seller.id}/avatar`)).status).toBe(404);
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

  describe('vendedor logado (vendedor = funcionário)', () => {
    let sellerProfile: UserDto;
    let ownEmployee: EmployeeDto;
    let sellerSale: SaleDetailsDto;

    beforeAll(async () => {
      sellerProfile = (await sellerUser.get<UserDto>('/auth/me')).body;
      ownEmployee = (await sellerUser.get<EmployeeDto>('/employees/me')).body;
    });

    it('GET /employees/me devolve o cadastro de funcionário do próprio login', () => {
      expect(ownEmployee).toMatchObject({ email: sellerProfile.email, hasLogin: true });
    });

    it('registra venda sem escolher vendedor: a venda e a comissão são dele', async () => {
      const response = await sellerUser.post<SaleDetailsDto>('/sales', {
        items: [{ productId: product.id, quantity: 1 }],
      });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        createdBy: sellerProfile.id,
        employeeId: ownEmployee.id,
        commissionRate: ownEmployee.commissionRate,
      });
      sellerSale = response.body;
    });

    it('não registra venda em nome de outro vendedor (403)', async () => {
      const response = await sellerUser.post('/sales', {
        employeeId: seller.id,
        items: [{ productId: otherProduct.id, quantity: 1 }],
      });

      expect(response.status).toBe(403);
    });

    it('enxerga as próprias vendas, inclusive as lançadas pelo admin em seu nome', async () => {
      const byAdmin = await admin.post<SaleDetailsDto>('/sales', {
        employeeId: ownEmployee.id,
        items: [{ productId: otherProduct.id, quantity: 1 }],
      });
      const response = await sellerUser.get<Page<SaleSummaryDto>>('/sales?pageSize=100');
      const ids = response.body.items.map((s) => s.id);

      expect(ids).toEqual(expect.arrayContaining([sellerSale.id, byAdmin.body.id]));
      expect(response.body.items.every((s) => s.employeeId === ownEmployee.id)).toBe(true);
      expect((await sellerUser.get(`/sales/${byAdmin.body.id}`)).status).toBe(200);
    });

    it('venda de outro vendedor responde 404 (não revela que existe)', async () => {
      expect((await sellerUser.get(`/sales/${sale.id}`)).status).toBe(404);
    });

    it('filtrar por outro vendedor não vaza vendas: o filtro é trocado pelo próprio vendedor', async () => {
      const response = await sellerUser.get<Page<SaleSummaryDto>>(`/sales?employeeId=${seller.id}&pageSize=100`);

      expect(response.status).toBe(200);
      expect(response.body.items.length).toBeGreaterThan(0);
      expect(response.body.items.every((s) => s.employeeId === ownEmployee.id)).toBe(true);
    });

    it('não cancela venda, nem a própria (403)', async () => {
      const response = await sellerUser.post(`/sales/${sellerSale.id}/cancel`, { reason: 'Quero cancelar' });

      expect(response.status).toBe(403);
    });
  });

  describe('vendedor inativo', () => {
    it('não pode receber vendas (422) e o login dele é bloqueado (403)', async () => {
      const inactiveSeller = await admin.post<EmployeeDto>('/employees', {
        name: 'Ex-vendedor',
        email: 'ex@autoparts.test',
        commissionRate: 5,
        password: 'ExVendedor123',
      });
      await admin.put(`/employees/${inactiveSeller.body.id}`, { active: false });

      const response = await admin.post('/sales', {
        employeeId: inactiveSeller.body.id,
        items: [{ productId: otherProduct.id, quantity: 1 }],
      });
      expect(response.status).toBe(422);

      const login = await app.api.post('/auth/login', { email: 'ex@autoparts.test', password: 'ExVendedor123' });
      expect(login.status).toBe(403);
    });

    it('o e-mail de um vendedor com login não muda pelo cadastro de funcionário (422)', async () => {
      const response = await admin.put(`/employees/${seller.id}`, { email: 'outro@autoparts.test' });
      expect(response.status).toBe(422);
    });
  });

  describe('funcionário antigo, sem login', () => {
    it('admin libera o acesso e o funcionário passa a vender pelo próprio login', async () => {
      const legacy = await admin.post<EmployeeDto>('/employees', {
        name: 'Antigo Sem Login',
        email: 'antigo@autoparts.test',
        commissionRate: 7,
      });
      expect(legacy.body.hasLogin).toBe(false);

      const granted = await admin.post<EmployeeDto>(`/employees/${legacy.body.id}/login`, { password: 'Antigo1234' });
      expect(granted.status).toBe(201);
      expect(granted.body.hasLogin).toBe(true);

      const again = await admin.post(`/employees/${legacy.body.id}/login`, { password: 'Antigo1234' });
      expect(again.status).toBe(422);

      const legacyLogin = await app.api.login('antigo@autoparts.test', 'Antigo1234');
      const sold = await legacyLogin.post<SaleDetailsDto>('/sales', {
        items: [{ productId: otherProduct.id, quantity: 1 }],
      });
      expect(sold.body).toMatchObject({ employeeId: legacy.body.id, commissionRate: 7 });
    });
  });

  describe('pedidos simultâneos', () => {
    /*
     * 6 pedidos ao mesmo tempo disputando 3 unidades: exatamente 3 vendem e o saldo termina em 0.
     * O PGlite tem uma única conexão e roda as transações em fila, então nele só a REGRA é testada.
     * A disputa de locks entre conexões acontece com TEST_DATABASE_URL (é assim que a CI roda).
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

    it('pedidos com os mesmos itens em ordem trocada não travam um ao outro (deadlock)', async () => {
      const first = await createProduct('VENDA-ORDEM-A', 1_000, 10);
      const second = await createProduct('VENDA-ORDEM-B', 1_000, 10);
      const items = [first, second].map((product) => ({ productId: product.id, quantity: 1 }));

      const responses = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          admin.post('/sales', { employeeId: seller.id, items: i % 2 ? items : items.toReversed() }),
        ),
      );

      expect(responses.map((r) => r.status)).toEqual(Array(8).fill(201));
      expect([await stockOf(first.id), await stockOf(second.id)]).toEqual([2, 2]);
    });

    it.runIf(HAS_REAL_LOCKS)('a venda espera quem travou o produto e enxerga o saldo novo', async () => {
      const last = await createProduct('VENDA-LOCK', 10_000, 1);
      let commit = () => {};
      const mayCommit = new Promise<void>((resolve) => (commit = resolve));

      // Outra transação trava o produto e leva a última unidade, mas ainda não deu COMMIT.
      let rival = Promise.resolve();
      await new Promise<void>((locked, failed) => {
        rival = app.db.transaction(async () => {
          await app.db.query('UPDATE products SET stock_quantity = 0 WHERE id = $1', [last.id]);
          locked();
          await mayCommit;
        });
        rival.catch(failed);
      });

      const sale = admin.post('/sales', { employeeId: seller.id, items: [{ productId: last.id, quantity: 1 }] });
      try {
        await vi.waitFor(async () => {
          const waiting = await app.db.query(
            `SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`,
          );
          expect(waiting).toHaveLength(1);
        }, 5_000);
      } finally {
        commit();
        await rival;
      }

      // Sem o FOR UPDATE, a venda teria lido o saldo antigo (1) e vendido a mesma unidade de novo.
      expect((await sale).status).toBe(422);
      expect(await stockOf(last.id)).toBe(0);
    });
  });
});
