import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { UserDto } from '../../src/modules/identity/application/user-dto.js';
import type { Page } from '../../src/shared/application/pagination.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, TEST_USERS, type TestApp } from './support/test-app.js';

/*
 * Atenção: o login tem rate limit de 10 tentativas por IP a cada 15 minutos, e cada arquivo
 * de teste sobe a sua própria API. Este arquivo usa poucas tentativas antes do teste de
 * força bruta, que precisa ser o ÚLTIMO.
 */
describe('identidade: login, cadastro e gestão de usuários', () => {
  let app: TestApp;
  let admin: ApiClient;
  let adminProfile: UserDto;

  beforeAll(async () => {
    app = await startTestApp();
    admin = await app.loginAsAdmin();
    adminProfile = (await admin.get<UserDto>('/auth/me')).body;
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('login e sessão', () => {
    it('rotas protegidas exigem login (401)', async () => {
      const response = await app.api.get('/products');

      expect(response.status).toBe(401);
      expect(response.error?.code).toBe('UNAUTHORIZED');
    });

    it('senha errada e e-mail inexistente recebem a MESMA resposta (não revela quem tem conta)', async () => {
      const wrongPassword = await app.api.post('/auth/login', {
        email: TEST_USERS.adminEmail,
        password: 'SenhaErrada123',
      });
      const unknownEmail = await app.api.post('/auth/login', {
        email: 'ninguem@autoparts.test',
        password: 'SenhaErrada123',
      });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPassword.error?.message).toBe(unknownEmail.error?.message);
    });

    it('o token vai num cookie HttpOnly + SameSite=Strict e não aparece no corpo', async () => {
      const response = await app.api.post<{ user: UserDto }>('/auth/login', {
        email: TEST_USERS.sellerEmail,
        password: TEST_USERS.sellerPassword,
      });

      expect(response.status).toBe(200);
      expect(response.setCookie).toMatch(/HttpOnly/i);
      expect(response.setCookie).toMatch(/SameSite=Strict/i);
      expect(response.body.user.role).toBe('SELLER');
      // Nem o token nem o hash/senha podem vazar no corpo (o booleano mustChangePassword é público).
      expect(JSON.stringify(response.body)).not.toMatch(/token|passwordHash|"password"/i);
    });

    it('GET /auth/me devolve o usuário da sessão', async () => {
      expect(adminProfile).toMatchObject({ email: TEST_USERS.adminEmail, role: 'ADMIN', active: true });
    });

    // O JWT é stateless: o logout manda o navegador apagar o cookie, mas um token copiado antes
    // continua válido até expirar. Por isso o cliente `admin` segue funcionando nos testes abaixo.
    // Revogar sessões no servidor é um dos próximos passos sugeridos no README.
    it('logout apaga o cookie de sessão', async () => {
      const response = await admin.post('/auth/logout');

      expect(response.status).toBe(204);
      expect(response.setCookie).toMatch(/access_token=;/);
    });
  });

  describe('cadastro público', () => {
    it('sempre cria conta de CLIENTE, mesmo que o cliente envie role ADMIN', async () => {
      const response = await app.api.post<UserDto>('/auth/register', {
        name: 'Cliente Curioso',
        email: 'curioso@autoparts.test',
        password: 'Senha1234',
        role: 'ADMIN',
      });

      expect(response.status).toBe(201);
      expect(response.body.role).toBe('CUSTOMER');
      expect(response.body.mustChangePassword).toBe(false);
      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('senha curta é barrada pelo schema da rota (400 com detalhe por campo)', async () => {
      const response = await app.api.post('/auth/register', {
        name: 'Senha Curta',
        email: 'curta@autoparts.test',
        password: 'abc1',
      });

      expect(response.status).toBe(400);
      expect(response.error?.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ path: 'password' })]),
      );
    });

    it('senha sem números é barrada pela regra de domínio (400)', async () => {
      const response = await app.api.post('/auth/register', {
        name: 'Senha Fraca',
        email: 'fraca@autoparts.test',
        password: 'somenteletras',
      });

      expect(response.status).toBe(400);
      expect(response.error?.code).toBe('VALIDATION');
      expect(response.error?.message).toMatch(/número/);
    });

    it('recusa e-mail já cadastrado, sem diferenciar maiúsculas (409)', async () => {
      const response = await app.api.post('/auth/register', {
        name: 'Duplicado',
        email: 'CURIOSO@autoparts.test',
        password: 'Senha1234',
      });

      expect(response.status).toBe(409);
    });
  });

  describe('gestão de usuários (somente admin)', () => {
    it('vendedor não acessa a gestão de usuários (403)', async () => {
      const sellerUser = await app.loginAsSeller();

      expect((await sellerUser.get('/users')).status).toBe(403);
    });

    it('admin não pode rebaixar o próprio perfil (422)', async () => {
      const response = await admin.patch(`/users/${adminProfile.id}`, { role: 'SELLER' });

      expect(response.status).toBe(422);
    });

    it('admin busca, promove e desativa outro usuário', async () => {
      const search = await admin.get<Page<UserDto>>('/users?search=curioso');
      expect(search.body.total).toBe(1);
      const user = search.body.items[0]!;

      const promoted = await admin.patch<UserDto>(`/users/${user.id}`, { role: 'ADMIN' });
      expect(promoted.body.role).toBe('ADMIN');

      const deactivated = await admin.patch<UserDto>(`/users/${user.id}`, { active: false });
      expect(deactivated.body.active).toBe(false);
    });

    it('desativar derruba a sessão já aberta na próxima requisição (401), sem esperar o token expirar', async () => {
      await app.api.post('/auth/register', { name: 'Sessao Aberta', email: 'sessao@autoparts.test', password: 'Senha1234' });
      const openSession = await app.api.login('sessao@autoparts.test', 'Senha1234');
      expect((await openSession.get('/store/profile')).status).toBe(200);

      const target = (await admin.get<Page<UserDto>>('/users?search=sessao@')).body.items[0]!;
      await admin.patch(`/users/${target.id}`, { active: false });

      const after = await openSession.get('/store/profile');
      expect(after.status).toBe(401);
      expect(after.error?.code).toBe('UNAUTHORIZED');
    });

    it('usuário desativado não consegue entrar (403)', async () => {
      const response = await app.api.post('/auth/login', {
        email: 'curioso@autoparts.test',
        password: 'Senha1234',
      });

      expect(response.status).toBe(403);
    });
  });

  // Precisa ser o último teste do arquivo: ele esgota o limite de tentativas de login.
  describe('proteção contra força bruta', () => {
    it('bloqueia o login com 429 depois de 10 tentativas', async () => {
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 11; attempt++) {
        const response = await app.api.post('/auth/login', {
          email: TEST_USERS.adminEmail,
          password: 'ChuteErrado123',
        });
        statuses.push(response.status);
      }

      expect(statuses.at(-1)).toBe(429);
      expect(statuses.filter((status) => status !== 429).every((status) => status === 401)).toBe(true);
    });
  });
});
