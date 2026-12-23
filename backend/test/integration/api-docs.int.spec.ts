import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserRole } from '../../src/shared/domain/auth.js';
import type { ApiClient } from './support/api-client.js';
import { DOCUMENTED_ROUTES, type DocumentedRoute } from './support/api-contract.js';
import { startTestApp, type TestApp } from './support/test-app.js';

/** Preenche os parâmetros com valores válidos que não existem no banco. */
const sampleUrl = ({ fullPath }: DocumentedRoute) =>
  fullPath.replace('{id}', '00000000-0000-4000-8000-000000000000').replace('{month}', '2026-01');

const label = (route: DocumentedRoute) => `${route.method.toUpperCase()} ${route.fullPath}`;

describe('Swagger e permissões documentadas', () => {
  let app: TestApp;
  let clients: Record<UserRole, ApiClient>;

  beforeAll(async () => {
    app = await startTestApp();
    clients = {
      ADMIN: await app.loginAsAdmin(),
      SELLER: await app.loginAsSeller(),
      CUSTOMER: await app.loginAsCustomer(),
    };
  });

  afterAll(async () => {
    await app?.close();
  });

  it('serve o documento e a página do Swagger, sem script dentro do HTML (CSP)', async () => {
    const document = await app.api.get<{ openapi: string; paths: object }>('/openapi.json');
    const page = await app.api.getBinary('/docs');
    const bundle = await app.api.getBinary('/docs/swagger-ui-bundle.js');

    expect(document.body.openapi).toBe('3.1.0');
    expect(Object.keys(document.body.paths).length).toBeGreaterThan(25);
    expect(page.contentType).toMatch(/text\/html/);
    expect(page.data.toString()).not.toMatch(/<script>/);
    expect(bundle.status).toBe(200);
    expect(bundle.contentType).toMatch(/javascript/);
  });

  it('documenta o cabeçalho opcional que evita pedido repetido', async () => {
    const { body } = await app.api.get<{ paths: Record<string, { post: { parameters: unknown[] } }> }>('/openapi.json');
    expect(body.paths['/store/orders']!.post.parameters).toEqual([
      expect.objectContaining({ name: 'idempotency-key', in: 'header', required: false }),
    ]);
  });

  // As demais rotas já têm uma resposta de sucesso conferida pelos outros testes (o ApiClient
  // compara cada resposta com o Swagger); estas só apareciam em casos de erro.
  it('respostas de sucesso no formato documentado: funcionário, metas, pedido e novo admin', async () => {
    const employees = await clients.ADMIN.get<{ items: Array<{ id: string }> }>('/employees');
    const orders = await clients.CUSTOMER.get<{ items: Array<{ id: string }> }>('/store/orders');
    const employeeId = employees.body.items[0]!.id;

    const responses = [
      await clients.ADMIN.get(`/employees/${employeeId}`),
      await clients.ADMIN.get(`/employees/${employeeId}/goals`),
      await clients.CUSTOMER.get(`/store/orders/${orders.body.items[0]!.id}`),
      await clients.ADMIN.post('/users', { name: 'Outra Admin', email: 'outra@autoparts.test', password: 'Senha1234' }),
    ];
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 201]);
  });

  // O acesso escrito no Swagger precisa ser o que os guards aplicam de verdade.
  it.each(DOCUMENTED_ROUTES.map((route) => [label(route), route] as const))('%s: acesso igual ao documentado', async (_name, route) => {
    const method = route.method.toUpperCase();
    const url = sampleUrl(route);

    if (route.access === 'PUBLIC') {
      if (route.method === 'get') expect([401, 403]).not.toContain((await app.api.request(method, url)).status);
      return;
    }

    expect((await app.api.request(method, url)).status).toBe(401);
    for (const [role, client] of Object.entries(clients) as Array<[UserRole, ApiClient]>) {
      if (!route.access.includes(role)) {
        expect((await client.request(method, url)).status, `${role} não deveria entrar`).toBe(403);
      } else if (route.method === 'get') {
        // Só leitura: escrever com cada perfil mudaria os dados do teste.
        expect([401, 403], `${role} deveria entrar`).not.toContain((await client.request(method, url)).status);
      }
    }
  });
});
