import { resolve } from 'node:path';
import { loadEnv } from '../config/env.js';
import { PgDatabase } from '../shared/infra/database/database.js';
import { runMigrations } from '../shared/infra/database/migrator.js';

// src/scripts e dist/scripts estão na mesma profundidade, então o caminho funciona nos dois casos.
const MIGRATIONS_DIR = resolve(import.meta.dirname, '../../database/migrations');

async function main() {
  const env = loadEnv();
  const db = new PgDatabase({ connectionString: env.DATABASE_URL });

  try {
    console.log('Executando migrations...');
    const executed = await runMigrations(db, MIGRATIONS_DIR);
    console.log(executed.length ? `${executed.length} migration(s) aplicada(s).` : 'Banco já está atualizado.');
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  console.error('Falha ao executar migrations', error);
  process.exit(1);
});
