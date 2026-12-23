import { expect, test } from '@playwright/test';
import { fillLogin, USERS } from './login';

test('vendedor filtra pelo carro do cliente, adiciona a peça e registra a venda', async ({
  page,
}) => {
  await page.goto('/login');
  await fillLogin(page, USERS.seller);
  await expect(page.getByRole('heading', { name: 'Nova venda' })).toBeVisible();

  await page.getByRole('link', { name: 'Buscar produtos' }).click();
  await page.getByLabel('Carro do cliente').selectOption('civic');

  // Espera a lista filtrada: nenhuma linha sem o carro escolhido.
  const rows = page.getByRole('main').getByRole('listitem');
  await expect(rows.filter({ hasNotText: 'Civic' })).toHaveCount(0);
  const row = rows
    .filter({ has: page.getByRole('button', { name: 'Adicionar', exact: true }) })
    .first();
  const product = (await row.locator('.info strong').textContent())!.trim();
  await row.getByRole('button', { name: 'Adicionar', exact: true }).click();

  await page.getByRole('link', { name: 'Ver venda' }).click();
  await expect(page.getByRole('main').getByText(product)).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar venda' }).click();

  await expect(page.getByText('Venda registrada com sucesso!')).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: product })).toBeVisible();
});
