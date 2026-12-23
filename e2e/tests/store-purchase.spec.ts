import { expect, test } from '@playwright/test';
import { fillLogin, USERS } from './login';

test('visitante escolhe o carro, entra só na hora de comprar e finaliza o pedido', async ({
  page,
}) => {
  await page.goto('/store/products');
  await page.getByRole('link', { name: 'Buscar por veículo' }).click();
  await page
    .getByRole('group', { name: 'Modelos de carro' })
    .getByRole('button', { name: /\bGol\b/ })
    .click();
  await expect(page).toHaveURL(/carro=gol/);

  const cards = page.getByRole('article');
  await expect(cards.first()).toContainText(/Serve em .*Gol/);
  for (const card of await cards.all()) await expect(card).toContainText(/Serve em .*Gol/);

  const card = cards.filter({ has: page.getByRole('button', { name: /^Adicionar/ }) }).first();
  const product = (await card.getByRole('heading').textContent())!.trim();
  const price = (await card.locator('.price').textContent())!.trim();
  await card.getByRole('button', { name: /^Adicionar/ }).click();

  const prompt = page.getByRole('dialog', { name: 'Falta pouco para comprar' });
  await expect(prompt).toContainText(product);
  await prompt.getByRole('link', { name: 'Entrar' }).click();
  await fillLogin(page, USERS.customer);

  // O produto escolhido antes do login já está no carrinho na volta.
  await page.getByRole('link', { name: 'Carrinho: 1 item(ns)' }).click();
  await expect(page.getByRole('main').getByText(product)).toBeVisible();
  await page.getByRole('button', { name: 'Finalizar compra' }).click();

  await expect(page.getByText('Compra confirmada!')).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: product })).toContainText(price);
});
