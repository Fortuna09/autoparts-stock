import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { EmployeeDto, SalesGoalDto } from '../../src/modules/employees/application/employee-dto.js';
import type { ProductDto } from '../../src/modules/inventory/application/inventory-dtos.js';
import { todayIn } from '../../src/modules/reports/application/period.js';
import type { SellerPerformance } from '../../src/modules/reports/application/use-cases/get-seller-performance.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, TEST_TIMEZONE, type TestApp } from './support/test-app.js';

/** PNG 1x1 válido (cabeçalho real), suficiente para a checagem de assinatura. */
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

describe('perfil do vendedor: contato, foto, metas e desempenho', () => {
  let app: TestApp;
  let admin: ApiClient;
  let seller: ApiClient;
  let me: EmployeeDto;
  const currentMonth = todayIn(TEST_TIMEZONE).slice(0, 7);

  beforeAll(async () => {
    app = await startTestApp();
    admin = await app.loginAsAdmin();
    seller = await app.loginAsSeller();
    me = (await seller.get<EmployeeDto>('/employees/me')).body;
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('contato', () => {
    it('o vendedor atualiza o próprio telefone/WhatsApp', async () => {
      const response = await seller.patch<EmployeeDto>('/employees/me', { phone: '(21) 97777-6666' });

      expect(response.status).toBe(200);
      expect(response.body.phone).toBe('(21) 97777-6666');
    });

    it('telefone inválido é recusado (400)', async () => {
      const response = await seller.patch('/employees/me', { phone: 'me liga' });
      expect(response.status).toBe(400);
    });

    it('o vendedor não altera a própria comissão pelo perfil (campo ignorado)', async () => {
      await seller.patch('/employees/me', { phone: null, commissionRate: 99 });
      const after = (await seller.get<EmployeeDto>('/employees/me')).body;

      expect(after.commissionRate).toBe(me.commissionRate);
      expect(after.phone).toBeNull();
    });

    it('admin não usa as rotas /me de vendedor (403)', async () => {
      expect((await admin.get('/employees/me')).status).toBe(403);
    });
  });

  describe('foto', () => {
    it('envia a foto como binário e qualquer membro da equipe consegue vê-la', async () => {
      const upload = await seller.sendBinary<EmployeeDto>('PUT', '/employees/me/avatar', TINY_PNG, 'image/png');

      expect(upload.status).toBe(200);
      expect(upload.body.avatarVersion).toEqual(expect.any(Number));

      const image = await admin.getBinary(`/employees/${me.id}/avatar`);
      expect(image.status).toBe(200);
      expect(image.contentType).toBe('image/png');
      expect(image.data.equals(TINY_PNG)).toBe(true);
    });

    it('recusa arquivo que não é imagem, mesmo com Content-Type de imagem (400)', async () => {
      const fake = await seller.sendBinary('PUT', '/employees/me/avatar', Buffer.from('<svg onload=alert(1)>'), 'image/png');
      expect(fake.status).toBe(400);

      const wrongType = await seller.sendBinary('PUT', '/employees/me/avatar', TINY_PNG, 'text/plain');
      expect(wrongType.status).toBe(400);
    });

    it('remove a foto', async () => {
      const removed = await seller.delete<EmployeeDto>('/employees/me/avatar');

      expect(removed.body.avatarVersion).toBeNull();
      expect((await admin.getBinary(`/employees/${me.id}/avatar`)).status).toBe(404);
    });
  });

  describe('metas (admin) e desempenho (vendedor)', () => {
    it('somente o admin define metas', async () => {
      const attempt = await seller.put(`/employees/${me.id}/goals/${currentMonth}`, { targetCents: 1 });
      expect(attempt.status).toBe(403);
    });

    it('admin define a meta do mês; definir de novo substitui', async () => {
      await admin.put(`/employees/${me.id}/goals/${currentMonth}`, { targetCents: 5_000_000 });
      const response = await admin.put<SalesGoalDto[]>(`/employees/${me.id}/goals/${currentMonth}`, {
        targetCents: 10_000_000,
      });

      expect(response.status).toBe(200);
      const thisMonth = response.body.filter((goal) => goal.month === currentMonth);
      expect(thisMonth).toEqual([expect.objectContaining({ targetCents: 10_000_000 })]);
    });

    it('mês inválido é recusado (400)', async () => {
      expect((await admin.put(`/employees/${me.id}/goals/2026-13`, { targetCents: 100 })).status).toBe(400);
    });

    it('o vendedor vê o progresso do mês subir a cada venda', async () => {
      const before = (await seller.get<SellerPerformance>('/reports/me/performance')).body;
      expect(before.current).toMatchObject({ month: currentMonth, targetCents: 10_000_000 });
      expect(before.history).toHaveLength(5);

      const product = (
        await admin.post<ProductDto>('/products', {
          sku: 'META-01',
          name: 'Produto da Meta',
          category: 'Teste',
          priceCents: 250_000,
          costCents: 100_000,
          minStock: 0,
          initialStock: 5,
        })
      ).body;
      await seller.post('/sales', { items: [{ productId: product.id, quantity: 2 }] });

      const after = (await seller.get<SellerPerformance>('/reports/me/performance')).body;
      expect(after.current.revenueCents - before.current.revenueCents).toBe(500_000);
      expect(after.current.salesCount - before.current.salesCount).toBe(1);
      expect(after.current.progress).toBeCloseTo(after.current.revenueCents / 10_000_000);
    });

    it('o desempenho é só do vendedor; os relatórios gerenciais continuam só do admin', async () => {
      expect((await admin.get('/reports/me/performance')).status).toBe(403);
      expect((await seller.get('/reports/sales')).status).toBe(403);
      expect((await admin.get('/reports/sales')).status).toBe(200);
    });
  });
});
