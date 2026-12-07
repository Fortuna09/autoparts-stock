import { z } from 'zod';
import { loadEnv } from '../config/env.js';
import { PgDatabase } from '../shared/infra/database/database.js';
import { runSeed } from './seed-runner.js';

const seedEnvSchema = z.object({
  SEED_ADMIN_EMAIL: z.email().default('admin@autoparts.local'),
  SEED_ADMIN_PASSWORD: z.string().min(8, 'Defina SEED_ADMIN_PASSWORD no .env'),
  SEED_STANDARD_EMAIL: z.email().default('vendas@autoparts.local'),
  SEED_STANDARD_PASSWORD: z.string().min(8, 'Defina SEED_STANDARD_PASSWORD no .env'),
});

async function main() {
  const env = loadEnv();
  if (env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    throw new Error('Seed bloqueado em produção. Use --force se tiver certeza.');
  }
  const seedEnv = seedEnvSchema.parse(process.env);

  const db = new PgDatabase({ connectionString: env.DATABASE_URL, timezone: env.APP_TIMEZONE });
  try {
    console.log('Executando seed...');
    await runSeed(db, {
      adminEmail: seedEnv.SEED_ADMIN_EMAIL,
      adminPassword: seedEnv.SEED_ADMIN_PASSWORD,
      standardEmail: seedEnv.SEED_STANDARD_EMAIL,
      standardPassword: seedEnv.SEED_STANDARD_PASSWORD,
    });
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  console.error('Falha ao executar o seed', error);
  process.exit(1);
});
