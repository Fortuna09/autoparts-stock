import type { Page } from '@playwright/test';

/** Contas do seed de teste (TEST_USERS em backend/test/integration/support/test-app.ts). */
export const USERS = {
  admin: { email: 'admin@autoparts.test', password: 'TestAdmin123' },
  customer: { email: 'cliente@autoparts.test', password: 'TestCliente123' },
  seller: { email: 'vendedor@autoparts.test', password: 'TestVendas123' },
};

/** Preenche a tela de login, que já precisa estar aberta. */
export async function fillLogin(
  page: Page,
  user: { email: string; password: string },
): Promise<void> {
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Senha').fill(user.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}
