import { readdir } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '../../src/shared/infra/database/migrator.js';
import { runSeed } from '../../src/scripts/seed-runner.js';
import { MIGRATIONS_DIR, startTestApp, TEST_USERS, type TestApp } from './support/test-app.js';

describe('banco de dados: migrations, seed e constraints', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await startTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  const count = async (sql: string) => (await app.db.queryOne<{ n: number }>(sql))?.n ?? 0;

  it('aplica todas as migrations e registra cada uma em schema_migrations', async () => {
    const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql'));
    const applied = await app.db.query<{ name: string }>('SELECT name FROM schema_migrations ORDER BY name');

    expect(applied.map((row) => row.name)).toEqual(files.sort());
  });

  it('não reaplica migrations já executadas', async () => {
    expect(await runMigrations(app.db, MIGRATIONS_DIR, () => undefined)).toEqual([]);
  });

  it('o seed gera usuários, funcionários, produtos e vendas simuladas', async () => {
    // admin, 5 vendedores (cada funcionário com o próprio login) e o cliente de demonstração
    expect(await count('SELECT COUNT(*)::int AS n FROM users')).toBe(7);
    expect(await count('SELECT COUNT(*)::int AS n FROM employees')).toBe(5);
    expect(await count(`SELECT COUNT(*)::int AS n FROM employees WHERE user_id IS NULL`)).toBe(0);
    expect(await count('SELECT COUNT(*)::int AS n FROM products')).toBeGreaterThan(10);
    expect(await count('SELECT COUNT(*)::int AS n FROM sales')).toBeGreaterThan(50);
    expect(await count(`SELECT COUNT(*)::int AS n FROM sales WHERE channel = 'ONLINE'`)).toBeGreaterThan(0);
  });

  it('constraints impedem venda online com vendedor ou comissão, mesmo com SQL direto', async () => {
    const online = `(SELECT id FROM sales WHERE channel = 'ONLINE' LIMIT 1)`;
    await expect(app.db.query(`UPDATE sales SET commission_cents = 10 WHERE id = ${online}`)).rejects.toMatchObject({
      code: '23514',
    });
    await expect(
      app.db.query(`UPDATE sales SET employee_id = (SELECT id FROM employees LIMIT 1) WHERE id = ${online}`),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('o seed é idempotente', async () => {
    const before = await count('SELECT COUNT(*)::int AS n FROM sales');
    await runSeed(app.db, TEST_USERS, () => undefined);

    expect(await count('SELECT COUNT(*)::int AS n FROM sales')).toBe(before);
  });

  it('nenhum produto fica com estoque negativo', async () => {
    expect(await count('SELECT COUNT(*)::int AS n FROM products WHERE stock_quantity < 0')).toBe(0);
  });

  it('o saldo de cada produto é igual à soma das movimentações (livro-razão)', async () => {
    const divergent = await app.db.query(`
      SELECT p.id
        FROM products p
        LEFT JOIN (SELECT product_id, SUM(quantity) AS total FROM stock_movements GROUP BY product_id) m
          ON m.product_id = p.id
       WHERE COALESCE(m.total, 0) <> p.stock_quantity`);

    expect(divergent).toEqual([]);
  });

  it('nenhuma venda fica com data no futuro', async () => {
    expect(await count('SELECT COUNT(*)::int AS n FROM sales WHERE created_at > now()')).toBe(0);
  });

  it('a constraint CHECK impede estoque negativo mesmo com SQL direto', async () => {
    await expect(
      app.db.query('UPDATE products SET stock_quantity = -1 WHERE id = (SELECT id FROM products LIMIT 1)'),
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('uma falha no meio da transação desfaz tudo (rollback)', async () => {
    const before = await count('SELECT COUNT(*)::int AS n FROM employees');

    await expect(
      app.db.transaction(async () => {
        await app.db.query(
          `INSERT INTO employees (name, commission_rate, hired_at) VALUES ($1, $2, CURRENT_DATE)`,
          ['Temporário', 5],
        );
        throw new Error('falha simulada');
      }),
    ).rejects.toThrow('falha simulada');

    expect(await count('SELECT COUNT(*)::int AS n FROM employees')).toBe(before);
  });
});
