import { loadEnv } from './config/env.js';
import { composeApp } from './compose-app.js';
import { PgDatabase } from './shared/infra/database/database.js';

/** Ponto de entrada: lê o ambiente, abre o banco, monta a aplicação e sobe o servidor HTTP. */
async function bootstrap() {
  const env = loadEnv();

  const db = new PgDatabase({
    connectionString: env.DATABASE_URL,
    maxConnections: env.DB_POOL_MAX,
    timezone: env.APP_TIMEZONE,
  });
  await db.ping();

  const app = composeApp(db, {
    corsOrigin: env.CORS_ORIGIN,
    timezone: env.APP_TIMEZONE,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresInMinutes: env.JWT_EXPIRES_IN_MINUTES,
    allowPublicSignup: env.ALLOW_PUBLIC_SIGNUP,
    secureCookies: env.NODE_ENV === 'production',
    trustProxyHops: env.TRUST_PROXY_HOPS,
    apiDocs: env.API_DOCS,
  });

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
