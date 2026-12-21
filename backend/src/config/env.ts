import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3333),

  DATABASE_URL: z.string().startsWith('postgres', 'DATABASE_URL deve ser uma URL postgres://'),
  DB_POOL_MAX: z.coerce.number().int().positive().default(10),
  APP_TIMEZONE: z
    .string()
    .regex(/^[A-Za-z_]+(\/[A-Za-z_]+)*$/, 'APP_TIMEZONE deve ser um fuso IANA, ex.: America/Sao_Paulo')
    .default('America/Sao_Paulo'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET deve ter pelo menos 32 caracteres'),
  JWT_EXPIRES_IN_MINUTES: z.coerce.number().int().positive().default(480),

  CORS_ORIGIN: z.string().default('http://localhost:4200'),
  ALLOW_PUBLIC_SIGNUP: z.stringbool().default(true),
  // Swagger UI em /api/docs e o documento em /api/openapi.json.
  API_DOCS: z.stringbool().default(true),
  // Quantos proxies reversos ficam à frente da API (0 em dev; 2 com Netlify -> Render).
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Lê e valida as variáveis de ambiente uma única vez, na inicialização.
 * Se algo estiver errado a aplicação falha imediatamente (fail fast),
 * em vez de quebrar no meio de uma requisição.
 */
export function loadEnv(): Env {
  try {
    // API nativa do Node (>= 21.7) — dispensa a dependência "dotenv".
    process.loadEnvFile();
  } catch {
    // Sem arquivo .env: usamos apenas as variáveis já definidas no ambiente.
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Variáveis de ambiente inválidas:\n' + z.prettifyError(parsed.error));
    process.exit(1);
  }
  return parsed.data;
}
