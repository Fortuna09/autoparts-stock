import { AsyncLocalStorage } from 'node:async_hooks';
import { PGlite, types, type Transaction } from '@electric-sql/pglite';
import type { QueryResultRow } from 'pg';
import type { Database } from '../../../src/shared/infra/database/database.js';

/** Mesmas conversões do `PgDatabase`: BIGINT/NUMERIC viram number e DATE fica 'YYYY-MM-DD'. */
const PARSERS = {
  [types.INT8]: (value: string) => Number(value),
  [types.NUMERIC]: (value: string) => Number(value),
  [types.DATE]: (value: string) => value,
};

export interface PgliteDatabaseOptions {
  timezone?: string;
}

/**
 * Adaptador de testes para a interface `Database`, usando o PGlite: o PostgreSQL de verdade
 * compilado para WebAssembly, rodando dentro do processo do Node e em memória.
 *
 * Os mesmos SQLs de produção rodam aqui (migrations, `FOR UPDATE`, `UNNEST`, CHECKs), sem Docker.
 * Cada suíte cria o seu banco, então os arquivos de teste não interferem uns nos outros.
 */
export class PgliteDatabase implements Database {
  private readonly transactionContext = new AsyncLocalStorage<Transaction>();

  private constructor(private readonly lite: PGlite) {}

  static async create({ timezone = 'UTC' }: PgliteDatabaseOptions = {}): Promise<PgliteDatabase> {
    const lite = await PGlite.create({ parsers: PARSERS });
    await lite.query(`SELECT set_config('TimeZone', $1, false)`, [timezone]);
    return new PgliteDatabase(lite);
  }

  async query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params: readonly unknown[] = [],
  ): Promise<R[]> {
    const executor = this.transactionContext.getStore() ?? this.lite;

    // Igual ao driver `pg`: sem parâmetros, usa o protocolo simples, que aceita vários comandos
    // separados por `;` (é assim que as migrations rodam).
    if (params.length === 0) {
      const results = await executor.exec(text);
      return (results.at(-1)?.rows ?? []) as R[];
    }

    const result = await executor.query<R>(text, [...params]);
    return result.rows;
  }

  async queryOne<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params: readonly unknown[] = [],
  ): Promise<R | null> {
    const rows = await this.query<R>(text, params);
    return rows[0] ?? null;
  }

  async transaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.transactionContext.getStore()) {
      return work();
    }
    // O PGlite tem uma única conexão: `transaction()` segura um mutex até o COMMIT/ROLLBACK.
    // Transações concorrentes rodam uma de cada vez e consultas de fora esperam a vez delas.
    return this.lite.transaction((tx) => this.transactionContext.run(tx, work));
  }

  async ping(): Promise<void> {
    await this.lite.query('SELECT 1');
  }

  async close(): Promise<void> {
    await this.lite.close();
  }
}
