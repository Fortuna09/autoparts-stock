import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserDto } from '../../src/modules/identity/application/user-dto.js';
import type { CatalogProductDto } from '../../src/modules/inventory/application/use-cases/browse-catalog.js';
import type { ProductDto, StockMovementDto } from '../../src/modules/inventory/application/inventory-dtos.js';
import type {
  OrderDetailsDto,
  OrderSummaryDto,
  SaleDetailsDto,
} from '../../src/modules/sales/application/sale-dtos.js';
import type { Page } from '../../src/shared/application/pagination.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, type TestApp } from './support/test-app.js';

interface CounterSignup {
  customer: UserDto;
  temporaryPassword: string;
}

/*
 * Perfis CLIENTE e VENDEDOR: cadastro no balcão com senha temporária, troca de senha,
 * loja online (catálogo + checkout) e isolamento de acesso entre os perfis.
 * Atenção ao rate limit de login (10 por IP): este arquivo usa 8 tentativas.
 */
describe('loja online e perfis de acesso', () => {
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
        sku: 'LOJA-ONLINE-01',
        name: 'Ponteira de Escape Loja',
        category: 'Escapamento',
        priceCents: 15_000,
        costCents: 9_000,
        minStock: 1,
        initialStock: 5,
      })
    ).body;
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('isolamento entre perfis', () => {
    it('cliente não acessa nenhuma área da gestão (403)', async () => {
      for (const path of ['/products', '/sales', '/employees', '/customers', '/users', '/reports/sales']) {
        expect((await customer.get(path)).status, path).toBe(403);
      }
    });

    it('equipe da loja não finaliza pedidos online (403)', async () => {
      const items = [{ productId: product.id, quantity: 1 }];
      expect((await seller.post('/store/orders', { items })).status).toBe(403);
      expect((await admin.post('/store/orders', { items })).status).toBe(403);
    });

    it('somente o admin cadastra vendedores', async () => {
      const attempt = await seller.post('/users', {
        name: 'Vendedor Pirata',
        email: 'pirata@autoparts.test',
        password: 'Senha1234',
        role: 'SELLER',
      });
      expect(attempt.status).toBe(403);
    });
  });

  describe('cadastro do cliente no balcão', () => {
    let signup: CounterSignup;

    it('vendedor cria a conta do cliente e recebe uma senha temporária uma única vez', async () => {
      const response = await seller.post<CounterSignup>('/customers', {
        name: 'Marcos Balcão',
        email: 'marcos@autoparts.test',
      });

      expect(response.status).toBe(201);
      signup = response.body;
      expect(signup.customer).toMatchObject({ role: 'CUSTOMER', mustChangePassword: true });
      expect(signup.temporaryPassword).toMatch(/^(?=.*[A-Za-z])(?=.*\d).{10}$/);
    });

    it('a venda de balcão fica vinculada à conta do cliente', async () => {
      const search = await seller.get<Page<UserDto>>('/customers?search=marcos');
      expect(search.body.items.map((user) => user.id)).toEqual([signup.customer.id]);

      // O vendedor logado não escolhe vendedor: a venda (e a comissão de 5%) é dele.
      const sale = await seller.post<SaleDetailsDto>('/sales', {
        customerId: signup.customer.id,
        items: [{ productId: product.id, quantity: 1 }],
      });

      expect(sale.status).toBe(201);
      expect(sale.body).toMatchObject({
        channel: 'STORE',
        customerId: signup.customer.id,
        customerName: 'Marcos Balcão',
        commissionCents: 750,
      });
    });

    it('cliente entra com a senha temporária e troca pela própria senha', async () => {
      const temporary = await app.api.login('marcos@autoparts.test', signup.temporaryPassword);
      expect((await temporary.get<UserDto>('/auth/me')).body.mustChangePassword).toBe(true);

      const wrong = await temporary.patch('/auth/me/password', {
        currentPassword: 'naoEhEssa123',
        newPassword: 'MinhaSenha123',
      });
      expect(wrong.status).toBe(422);

      const changed = await temporary.patch<UserDto>('/auth/me/password', {
        currentPassword: signup.temporaryPassword,
        newPassword: 'MinhaSenha123',
      });
      expect(changed.status).toBe(200);
      expect(changed.body.mustChangePassword).toBe(false);

      const withNewPassword = await app.api.login('marcos@autoparts.test', 'MinhaSenha123');
      const orders = await withNewPassword.get<Page<OrderSummaryDto>>('/store/orders');
      // A compra feita no balcão aparece em "Meus pedidos".
      expect(orders.body.items).toHaveLength(1);
      expect(orders.body.items[0]!.channel).toBe('STORE');
    });
  });

  describe('visitante (sem login)', () => {
    it('navega pelo catálogo, categorias e fotos sem login', async () => {
      const catalog = await app.api.get<Page<CatalogProductDto>>('/store/products?search=LOJA-ONLINE');
      expect(catalog.status).toBe(200);
      expect(catalog.body.items[0]).toMatchObject({ id: product.id, available: true });
      expect(catalog.body.items[0]).not.toHaveProperty('costCents');

      expect((await app.api.get<string[]>('/store/products/categories')).status).toBe(200);
      expect((await app.api.get(`/store/products/${product.id}`)).status).toBe(200);
    });

    it('produtos do seed já vêm com foto real (JPEG) na vitrine', async () => {
      const catalog = await app.api.get<Page<CatalogProductDto>>('/store/products?search=RODA-ARO18-BK');
      const [wheel] = catalog.body.items;
      expect(wheel?.imageVersion).toEqual(expect.any(Number));

      const image = await app.api.getBinary(`/store/products/${wheel!.id}/image`);
      expect(image.status).toBe(200);
      expect(image.contentType).toBe('image/jpeg');
      expect(image.data.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    });

    it('não compra nem vê pedidos sem login (401)', async () => {
      const order = await app.api.post('/store/orders', { items: [{ productId: product.id, quantity: 1 }] });
      expect(order.status).toBe(401);
      expect((await app.api.get('/store/orders')).status).toBe(401);
      expect((await app.api.get('/store/profile')).status).toBe(401);
    });
  });

  describe('catálogo e checkout', () => {
    let order: OrderDetailsDto;

    it('catálogo não expõe custo nem saldo exato de estoque', async () => {
      const response = await customer.get<Page<CatalogProductDto>>('/store/products?search=LOJA-ONLINE');

      expect(response.status).toBe(200);
      const [item] = response.body.items;
      expect(item).toMatchObject({ id: product.id, priceCents: 15_000, available: true, maxQuantity: 4 });
      expect(item).not.toHaveProperty('costCents');
      expect(item).not.toHaveProperty('stockQuantity');
    });

    it('checkout vira uma venda ONLINE real: baixa estoque e não gera comissão', async () => {
      const response = await customer.post<OrderDetailsDto>('/store/orders', {
        items: [{ productId: product.id, quantity: 2 }],
      });

      expect(response.status).toBe(201);
      order = response.body;
      expect(order).toMatchObject({ channel: 'ONLINE', status: 'COMPLETED', totalCents: 30_000 });
      expect(order).not.toHaveProperty('commissionCents');

      const stock = await admin.get<ProductDto>(`/products/${product.id}`);
      expect(stock.body.stockQuantity).toBe(2); // 5 - 1 (balcão) - 2 (online)

      const asAdmin = await admin.get<SaleDetailsDto>(`/sales/${order.id}`);
      expect(asAdmin.body).toMatchObject({ channel: 'ONLINE', employeeId: null, commissionCents: 0 });
    });

    it('recusa o pedido inteiro quando falta estoque', async () => {
      const response = await customer.post('/store/orders', { items: [{ productId: product.id, quantity: 3 }] });

      expect(response.status).toBe(422);
      expect((await admin.get<ProductDto>(`/products/${product.id}`)).body.stockQuantity).toBe(2);
    });

    it('cliente vê os próprios pedidos e não enxerga pedidos de outros (404)', async () => {
      const mine = await customer.get<Page<OrderSummaryDto>>('/store/orders');
      expect(mine.body.items.map((item) => item.id)).toContain(order.id);

      const other = await app.api.login('marcos@autoparts.test', 'MinhaSenha123');
      expect((await other.get(`/store/orders/${order.id}`)).status).toBe(404);
    });
  });

  describe('disputa pela última unidade e pedido repetido', () => {
    let rival: ApiClient;

    beforeAll(async () => {
      const account = { name: 'Rita Rival', email: 'rita@autoparts.test', password: 'SenhaRita123' };
      await app.api.post('/auth/register', account);
      rival = await app.api.login(account.email, account.password);
    });

    async function createProduct(sku: string, initialStock: number): Promise<ProductDto> {
      const response = await admin.post<ProductDto>('/products', {
        sku,
        name: `Peça ${sku}`,
        category: 'Teste',
        priceCents: 10_000,
        costCents: 5_000,
        minStock: 0,
        initialStock,
      });
      return response.body;
    }

    const buy = (client: ApiClient, productId: string, idempotencyKey: string = randomUUID(), quantity = 1) =>
      client.post<OrderDetailsDto>(
        '/store/orders',
        { items: [{ productId, quantity }] },
        { 'idempotency-key': idempotencyKey },
      );
    const stockOf = async (id: string) => (await admin.get<ProductDto>(`/products/${id}`)).body.stockQuantity;
    const salesOf = async (id: string) =>
      (await admin.get<Page<StockMovementDto>>(`/products/${id}/stock-movements`)).body.items.filter(
        (movement) => movement.type === 'SALE',
      );
    const ordersOf = async (client: ApiClient) => (await client.get<Page<OrderSummaryDto>>('/store/orders')).body.total;

    it('dois clientes, uma unidade: um compra e o outro é avisado, sem pedido gravado', async () => {
      const last = await createProduct('DISPUTA-ULTIMA', 1);
      const before = (await ordersOf(customer)) + (await ordersOf(rival));

      const responses = await Promise.all([buy(customer, last.id), buy(rival, last.id)]);

      expect(responses.map((response) => response.status).sort()).toEqual([201, 422]);
      const refused = responses.find((response) => response.status === 422)!;
      expect(refused.error?.details).toEqual({ problems: ['"Peça DISPUTA-ULTIMA": disponível 0, solicitado 1.'] });

      expect(await stockOf(last.id)).toBe(0);
      expect(await salesOf(last.id)).toHaveLength(1);
      expect((await ordersOf(customer)) + (await ordersOf(rival))).toBe(before + 1);
    });

    it('o mesmo pedido enviado várias vezes ao mesmo tempo compra uma vez só, mesmo sendo a última unidade', async () => {
      const last = await createProduct('REPETE-ULTIMA', 1);
      const key = randomUUID();

      const responses = await Promise.all(Array.from({ length: 4 }, () => buy(customer, last.id, key)));

      // Ninguém recebe "sem estoque": todas as respostas são o MESMO pedido.
      expect(responses.map((response) => response.status)).toEqual([201, 201, 201, 201]);
      expect(new Set(responses.map((response) => response.body.id)).size).toBe(1);
      expect(await salesOf(last.id)).toHaveLength(1);
    });

    it('a chave é de cada cliente: outro cliente com a mesma chave faz o próprio pedido', async () => {
      const item = await createProduct('REPETE-CLIENTES', 5);
      const key = randomUUID();

      const [mine, theirs] = [await buy(customer, item.id, key), await buy(rival, item.id, key)];

      expect(theirs.status).toBe(201);
      expect(theirs.body.id).not.toBe(mine.body.id);
      expect(await stockOf(item.id)).toBe(3);
    });

    it('a mesma chave com outros itens é recusada (409), sem mexer no estoque', async () => {
      const item = await createProduct('REPETE-OUTROS', 5);
      const key = randomUUID();
      await buy(customer, item.id, key);

      expect((await buy(customer, item.id, key, 2)).status).toBe(409);
      expect(await stockOf(item.id)).toBe(4);
    });

    it('um pedido recusado não gasta a chave: com estoque de novo, a mesma tentativa funciona', async () => {
      const item = await createProduct('REPETE-REPOSTO', 0);
      const key = randomUUID();
      expect((await buy(customer, item.id, key)).status).toBe(422);

      await admin.post(`/products/${item.id}/stock-movements`, { type: 'IN', quantity: 1, reason: 'Reposição' });

      expect((await buy(customer, item.id, key)).status).toBe(201);
    });

    it('recusa uma chave que não é UUID (400)', async () => {
      expect((await buy(customer, product.id, 'qualquer-coisa')).status).toBe(400);
    });
  });
});
