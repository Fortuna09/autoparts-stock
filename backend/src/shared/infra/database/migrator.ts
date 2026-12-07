import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Database } from './database.js';

/** Número arbitrário que identifica o lock de migração no PostgreSQL. */
const MIGRATION_LOCK_ID = 7_301_2026;

/**
 * Runner de migrations em SQL puro.
 * - Cada arquivo `.sql` é aplicado uma única vez (registrado em `schema_migrations`).
 * - Tudo roda em UMA transação: se uma migration falhar, nada é aplicado (DDL transacional do Postgres).
 * - O advisory lock impede que duas instâncias da API migrem o banco ao mesmo tempo.
 */
export async function runMigrations(
  db: Database,
  directory: string,
  log: (message: string) => void = console.log,
): Promise<string[]> {
  const files = (await readdir(directory)).filter((file) => file.endsWith('.sql')).sort();

  return db.transaction(async () => {
    await db.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK_ID]);
    await db.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const appliedRows = await db.query<{ name: string }>('SELECT name FROM schema_migrations');
    const applied = new Set(appliedRows.map((row) => row.name));
    const executed: string[] = [];

    for (const file of files) {
      if (applied.has(file)) continue;

      const sql = await readFile(join(directory, file), 'utf8');
      await db.query(sql);
      await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      executed.push(file);
      log(`  aplicada: ${file}`);
    }

    return executed;
  });
}
