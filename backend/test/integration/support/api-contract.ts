import { z } from 'zod';
import { composeModules } from '../../../src/compose-app.js';
import type { Database } from '../../../src/shared/infra/database/database.js';
import { expectedErrors } from '../../../src/shared/infra/http/api-docs/openapi-document.js';
import { errorResponse, IMAGE, type RouteDoc } from '../../../src/shared/infra/http/api-docs/route-docs.js';

export interface DocumentedRoute extends RouteDoc {
  /** Caminho completo, ainda com `{id}`. */
  fullPath: string;
}

/** Todas as rotas documentadas. Montar os módulos não consulta o banco. */
export const DOCUMENTED_ROUTES: DocumentedRoute[] = composeModules({} as Database, {
  timezone: 'America/Sao_Paulo',
  jwtSecret: 'contract-secret-with-at-least-32-characters',
  jwtExpiresInMinutes: 60,
  allowPublicSignup: true,
  secureCookies: false,
}).flatMap(({ basePath, docs }) =>
  docs.routes.map((route) => ({ ...route, fullPath: basePath + (route.path === '/' ? '' : route.path) })),
);

const matchers = DOCUMENTED_ROUTES.map((route) => ({
  route,
  pattern: new RegExp(`^${route.fullPath.replace(/\{\w+\}/g, '[^/]+')}/?$`),
  // "/me" e "/summary" antes de "/{id}", como no Express.
  variables: route.fullPath.split('{').length - 1,
})).sort((a, b) => a.variables - b.variables);

/**
 * Compara uma resposta REAL com o que o Swagger promete: status previsto e corpo no formato exato
 * (campo a mais, a menos ou de outro tipo falha). O `ApiClient` chama isto em toda requisição, então
 * cada teste de integração também testa a documentação.
 */
export function assertMatchesDocs(method: string, path: string, status: number, body: unknown): void {
  const pathname = path.split('?')[0]!;
  const route = matchers.find(({ route, pattern }) => route.method === method.toLowerCase() && pattern.test(pathname))?.route;
  if (!route) return; // Rota inexistente: os testes também conferem o 404.

  const where = `${method} ${route.fullPath} (${status})`;
  if (status >= 400) {
    if (!(expectedErrors(route) as number[]).includes(status)) {
      throw new Error(`Swagger: ${where} não documenta esse erro.`);
    }
    check(errorResponse, body, where);
    return;
  }

  const documented = route.status ?? 200;
  if (status !== documented) throw new Error(`Swagger: ${where} documenta o status ${documented}.`);
  if (route.response === IMAGE) return;
  if (route.response) check(route.response, body, where);
  else if (body !== null) throw new Error(`Swagger: ${where} documenta uma resposta sem corpo.`);
}

function check(schema: z.ZodType, body: unknown, where: string): void {
  const result = schema.safeParse(body);
  if (!result.success) throw new Error(`Swagger: ${where} respondeu fora do formato.\n${z.prettifyError(result.error)}`);
}
