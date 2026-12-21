import { loadEnv } from './config/env.js';
import { composeApp } from './compose-app.js';
import { PgDatabase } from './shared/infra/database/database.js';

/**
 * Entrada serverless (Vercel Functions): a mesma aplicação do `main.ts`, mas sem `listen`.
 * O módulo é carregado uma vez por instância, então o pool do `pg` é reaproveitado entre
 * requisições. Use um pooler (ex.: Supavisor do Supabase) e um pool pequeno (`DB_POOL_MAX`).
 */
const env = loadEnv();

const db = new PgDatabase({
  connectionString: env.DATABASE_URL,
  maxConnections: env.DB_POOL_MAX,
  timezone: env.APP_TIMEZONE,
});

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

export default app;
