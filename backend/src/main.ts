import { loadEnv } from './config/env.js';
import { createApp } from './app.js';
import { Database } from './shared/infra/database/database.js';

/**
 * Composition root: o ÚNICO lugar que conhece todas as implementações concretas.
 * Aqui instanciamos infraestrutura e injetamos nos módulos.
 */
async function bootstrap() {
  const env = loadEnv();

  const db = new Database({ connectionString: env.DATABASE_URL, maxConnections: env.DB_POOL_MAX });
  await db.ping();

  const app = createApp({ corsOrigin: env.CORS_ORIGIN, modules: [] });

  const server = app.listen(env.PORT, () => {
    console.log(`API rodando em http://localhost:${env.PORT}/api`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} recebido, encerrando...`);
    server.close(() => {
      db.close().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((error: unknown) => {
  console.error('Falha ao iniciar a API', error);
  process.exit(1);
});
