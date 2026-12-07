import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import type { PoolClient, QueryResultRow } from 'pg';

// Por padrão o driver devolve BIGINT (ex.: SUM/COUNT) e NUMERIC como string para não perder
// precisão. Nossos valores (centavos e percentuais) cabem com folga em um Number do JS.
pg.types.setTypeParser(pg.types.builtins.INT8, (value) => Number(value));
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (value) => Number(value));
// DATE (sem hora) vira Date no fuso local por padrão — mantemos como string 'YYYY-MM-DD'.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

export interface DatabaseOptions {
  connectionString: string;
  maxConnections?: number;
  /** Fuso da sessão: define como `::date` e `date_trunc('day', ...)` enxergam "um dia". */
  timezone?: string;
}

/**
 * Wrapper fino sobre o pool do `pg`.
 *
 * O truque está no AsyncLocalStorage: quando um caso de uso abre uma transação, o client
 * da transação fica "pendurado" no contexto assíncrono. Todo repositório que chamar
 * `db.query()` dentro desse fluxo usa automaticamente a mesma conexão/transação — sem
 * precisar passar `client` de mão em mão pelas camadas.
 */
export class Database {
  private readonly pool: pg.Pool;
  private readonly transactionContext = new AsyncLocalStorage<PoolClient>();

  constructor({ connectionString, maxConnections = 10, timezone = 'UTC' }: DatabaseOptions) {
    this.pool = new pg.Pool({
      connectionString,
      max: maxConnections,
      options: `-c TimeZone=${timezone}`,
    });
    this.pool.on('error', (error) => console.error('[pg-pool] erro em conexão ociosa', error));
  }

  async query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params: readonly unknown[] = [],
  ): Promise<R[]> {
    const executor = this.transactionContext.getStore() ?? this.pool;
    const result = await executor.query<R>(text, params as unknown[]);
    return result.rows;
  }

  async queryOne<R extends QueryResultRow = QueryResultRow>(
    text: string,
    params: readonly unknown[] = [],
  ): Promise<R | null> {
    const rows = await this.query<R>(text, params);
    return rows[0] ?? null;
  }

  /** Executa `work` em uma transação. Chamadas aninhadas reaproveitam a transação externa. */
  async transaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.transactionContext.getStore()) {
      return work();
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await this.transactionContext.run(client, work);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async ping(): Promise<void> {
    await this.pool.query('SELECT 1');
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
