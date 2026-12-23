import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { PgDatabase, type Database } from '../../../src/shared/infra/database/database.js';
import { PgliteDatabase } from './pglite-database.js';

/** Servidor PostgreSQL opcional. Sem ele, os testes usam o PGlite (em memória, sem Docker). */
const SERVER_URL = process.env.TEST_DATABASE_URL;

/** Só o PostgreSQL de verdade tem várias conexões, e portanto disputa de locks. */
export const HAS_REAL_LOCKS = Boolean(SERVER_URL);

/** Banco novo e vazio, exclusivo de quem chamou. O `close()` o descarta. */
export async function createTestDatabase(timezone: string): Promise<Database> {
  return SERVER_URL
    ? DisposablePgDatabase.create(SERVER_URL, timezone)
    : PgliteDatabase.create({ timezone });
}

/**
 * O `PgDatabase` de produção sobre um banco `autoparts_test_<aleatório>`, criado e apagado aqui.
 * O banco indicado na URL só serve para abrir a conexão: nada é gravado nele.
 */
class DisposablePgDatabase extends PgDatabase {
  private constructor(
    private readonly serverUrl: string,
    private readonly name: string,
    timezone: string,
  ) {
    const url = new URL(serverUrl);
    url.pathname = `/${name}`;
    super({ connectionString: url.href, maxConnections: 5, timezone });
  }

  static async create(serverUrl: string, timezone: string): Promise<DisposablePgDatabase> {
    const name = `autoparts_test_${randomBytes(6).toString('hex')}`;
    await runOnServer(serverUrl, `CREATE DATABASE ${name}`);
    return new DisposablePgDatabase(serverUrl, name, timezone);
  }

  override async close(): Promise<void> {
    await super.close();
    await runOnServer(this.serverUrl, `DROP DATABASE IF EXISTS ${this.name} WITH (FORCE)`);
  }
}

/** CREATE/DROP DATABASE não rodam em transação nem no próprio banco: usam uma conexão à parte. */
async function runOnServer(connectionString: string, sql: string): Promise<void> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}
