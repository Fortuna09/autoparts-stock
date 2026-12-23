import { type APIRequestContext, type Browser, expect, type Page, test } from '@playwright/test';
import { USERS } from './login';

const RIVAL = { name: 'Rita Rival', email: 'rita@autoparts.test', password: 'SenhaRita123' };

async function login(request: APIRequestContext, { email, password }: { email: string; password: string }) {
  const response = await request.post('/api/auth/login', { data: { email, password } });
  expect(response.ok()).toBe(true);
}

/** Produto novo com uma única unidade, cadastrado pelo admin. */
async function createLastUnit(request: APIRequestContext, name: string): Promise<string> {
  await login(request, USERS.admin);
  const response = await request.post('/api/products', {
    data: {
      sku: `E2E-${Date.now()}`,
      name,
      category: 'Teste',
      priceCents: 10_000,
      costCents: 5_000,
      minStock: 0,
      initialStock: 1,
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).id;
}

/** Cliente já logado, em um navegador só dele, com o produto no carrinho. */
async function openCart(browser: Browser, user: { email: string; password: string }, productId: string): Promise<Page> {
  const context = await browser.newContext();
  await login(context.request, user);
  const page = await context.newPage();
  await page.goto(`/store/products?comprar=${productId}`);
  await page.getByRole('link', { name: 'Carrinho: 1 item(ns)' }).click();
  await expect(page.getByRole('button', { name: 'Finalizar compra' })).toBeEnabled();
  return page;
}

test('dois clientes finalizam a última unidade juntos: um compra e o outro vê que esgotou', async ({
  browser,
  request,
}) => {
  const productId = await createLastUnit(request, 'Última Unidade em Disputa');
  await request.post('/api/auth/register', { data: RIVAL }); // 409 se já existir, sem problema
  const pages = [await openCart(browser, USERS.customer, productId), await openCart(browser, RIVAL, productId)];

  await Promise.all(pages.map((page) => page.getByRole('button', { name: 'Finalizar compra' }).click()));

  const confirmed = (page: Page) => page.getByText('Compra confirmada!');
  const soldOut = (page: Page) => page.getByText('Esgotado. Remova para continuar.');
  for (const page of pages) await expect(confirmed(page).or(soldOut(page))).toBeVisible();

  const winners = await Promise.all(pages.map((page) => confirmed(page).isVisible()));
  expect(winners.filter(Boolean)).toHaveLength(1);

  const loser = pages[winners.indexOf(false)]!;
  await expect(loser.getByRole('alert')).toContainText('nenhum pedido foi feito');
  await expect(loser.getByRole('button', { name: 'Finalizar compra' })).toBeDisabled();
  await loser.getByRole('button', { name: 'Remover' }).click();
  await expect(loser.getByText('Seu carrinho está vazio.')).toBeVisible();
});

test('a internet cai depois da compra: tentar de novo mostra o mesmo pedido, sem comprar outra vez', async ({
  browser,
  request,
}) => {
  const page = await openCart(browser, USERS.customer, await createLastUnit(request, 'Última Unidade sem Resposta'));
  const ordersCount = async () => (await (await page.request.get('/api/store/orders/summary')).json()).ordersCount;
  const before = await ordersCount();

  // A API recebe e grava o pedido, mas a resposta não chega ao navegador.
  await page.route(
    '**/api/store/orders',
    async (route) => {
      await route.fetch();
      await route.abort('connectionreset');
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Finalizar compra' }).click();
  await expect(page.getByRole('alert')).toContainText('Não recebemos a confirmação do pedido');

  await page.reload();
  await page.getByRole('button', { name: 'Finalizar compra' }).click();

  await expect(page.getByText('Compra confirmada!')).toBeVisible();
  expect(await ordersCount()).toBe(before + 1);
});
