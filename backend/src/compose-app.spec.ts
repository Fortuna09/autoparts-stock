import { describe, expect, it } from 'vitest';
import type { HttpModule } from './app.js';
import { composeModules } from './compose-app.js';
import type { Database } from './shared/infra/database/database.js';
import { buildOpenApiDocument } from './shared/infra/http/api-docs/openapi-document.js';

/** Montar os módulos não consulta o banco, então um objeto vazio basta. */
const modules = composeModules({} as Database, {
  timezone: 'America/Sao_Paulo',
  jwtSecret: 'unit-tests-secret-with-at-least-32-characters',
  jwtExpiresInMinutes: 60,
  allowPublicSignup: true,
  secureCookies: false,
});

/** Rotas registradas de verdade no Express, no formato do OpenAPI: "GET /{id}/image". */
function registeredRoutes({ router }: HttpModule): string[] {
  const stack = router.stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>;
  return stack.flatMap(({ route }) =>
    route ? Object.keys(route.methods).map((method) => `${method.toUpperCase()} ${route.path.replace(/:(\w+)/g, '{$1}')}`) : [],
  );
}

describe('documentação da API (Swagger)', () => {
  it.each(modules.map((module) => [module.basePath, module] as const))(
    '%s: toda rota registrada está documentada, e nada além delas',
    (_basePath, module) => {
      const documented = module.docs.routes.map(({ method, path }) => `${method.toUpperCase()} ${path}`);
      const registered = registeredRoutes(module);

      expect(registered.length).toBeGreaterThan(0);
      expect(documented.sort()).toEqual(registered.sort());
    },
  );

  const document = buildOpenApiDocument(modules);

  it('todo parâmetro do caminho está descrito', () => {
    for (const [path, operations] of Object.entries(document.paths)) {
      const inPath = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
      for (const operation of Object.values(operations)) {
        const parameters = (operation.parameters ?? []) as Array<{ name: string; in: string }>;
        expect(parameters.filter((parameter) => parameter.in === 'path').map((parameter) => parameter.name)).toEqual(inPath);
      }
    }
  });

  it('toda referência aponta para um schema que existe', () => {
    const references = [...JSON.stringify(document).matchAll(/"\$ref":"([^"]+)"/g)].map((match) => match[1]!);

    expect(references.length).toBeGreaterThan(0);
    for (const reference of new Set(references)) {
      expect(reference).toMatch(/^#\/components\/schemas\//);
      expect(document.components.schemas).toHaveProperty(reference.split('/').at(-1)!);
    }
  });

  it('a entrada documentada vem do schema que valida a rota', () => {
    const search = (document.paths['/store/products']!.get!.parameters as Array<{ name: string; schema: object }>).find(
      ({ name }) => name === 'pageSize',
    );
    expect(search?.schema).toEqual({ type: 'integer', minimum: 1, maximum: 100, default: 20 });
  });
});
