import { z } from 'zod';
import type { UserRole } from '../../../domain/auth.js';
import { IMAGE_CONTENT_TYPES } from '../../../domain/image.js';
import { ACCESS_TOKEN_COOKIE } from '../auth-guards.js';
import { errorResponse, IMAGE, type ErrorStatus, type ModuleDocs, type RouteDoc } from './route-docs.js';

type Json = Record<string, unknown>;

export interface OpenApiDocument {
  openapi: string;
  info: Json;
  servers: Json[];
  tags: Json[];
  paths: Record<string, Record<string, Json>>;
  components: { schemas: Record<string, unknown>; securitySchemes: Json };
}

/** O mínimo que o gerador precisa de cada módulo. */
export interface DocumentedModule {
  basePath: string;
  docs: ModuleDocs;
}

const ROLE_LABELS: Record<UserRole, string> = { ADMIN: 'admin', SELLER: 'vendedor', CUSTOMER: 'cliente' };

const ERROR_DESCRIPTIONS: Record<ErrorStatus, string> = {
  400: 'Dados inválidos',
  401: 'Não autenticado',
  403: 'Sem permissão',
  404: 'Não encontrado',
  409: 'Conflito com um registro existente',
  413: 'Arquivo acima do limite',
  422: 'Regra de negócio não atendida',
  429: 'Muitas tentativas; aguarde alguns minutos',
};

const DESCRIPTION = `API da AutoParts: loja online, balcão e gestão de estoque.

**Como testar aqui:** abra *Autenticação*, execute \`POST /auth/login\` e siga para as outras rotas. O login
grava um cookie \`httpOnly\` que o navegador envia sozinho nas próximas chamadas.
As rotas da loja marcadas como públicas funcionam sem login.

**Convenções:** dinheiro sempre em centavos (inteiro), datas em ISO 8601 e erros sempre no formato \`Error\`.`;

/** Gera o documento OpenAPI 3.1 a partir da documentação que cada módulo declara ao lado das rotas. */
export function buildOpenApiDocument(modules: readonly DocumentedModule[]): OpenApiDocument {
  const schemas: Record<string, unknown> = {};

  /** zod -> JSON Schema; schemas com `id` vão para `components` e viram referência. */
  const toSchema = (schema: z.ZodType, io: 'input' | 'output'): Json => {
    const { $schema: _, $defs, ...json } = z.toJSONSchema(schema, { io, override: simplify }) as Json;
    for (const [name, definition] of Object.entries(($defs as Json | undefined) ?? {})) {
      schemas[name] = moveRefs(definition);
    }
    return moveRefs(json) as Json;
  };

  const paths: OpenApiDocument['paths'] = {
    '/health': {
      get: {
        tags: ['Sistema'],
        summary: 'Verifica se a API está no ar',
        responses: {
          200: jsonContent('API no ar', toSchema(z.strictObject({ status: z.literal('ok'), timestamp: z.iso.datetime() }), 'output')),
        },
      },
    },
  };

  for (const { basePath, docs } of modules) {
    for (const route of docs.routes) {
      const path = basePath + (route.path === '/' ? '' : route.path);
      (paths[path] ??= {})[route.method] = toOperation(route, docs.tag, toSchema);
    }
  }

  return {
    openapi: '3.1.0',
    info: { title: 'AutoParts API', version: '1.0.0', description: DESCRIPTION },
    servers: [{ url: '/api' }],
    // A ordem daqui é a ordem das seções na tela: Autenticação primeiro e as da loja juntas.
    tags: [
      ...modules.map(({ docs }) => ({ name: docs.tag, description: docs.description })),
      { name: 'Sistema', description: 'Monitoramento.' },
    ].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    paths,
    components: {
      schemas,
      securitySchemes: {
        session: {
          type: 'apiKey',
          in: 'cookie',
          name: ACCESS_TOKEN_COOKIE,
          description: 'Cookie httpOnly gravado por `POST /auth/login`. O navegador o envia sozinho.',
        },
      },
    },
  };
}

type ToSchema = (schema: z.ZodType, io: 'input' | 'output') => Json;

function toOperation(route: RouteDoc, tag: string, toSchema: ToSchema): Json {
  const { access, status = 200, response } = route;
  const isPublic = access === 'PUBLIC';
  const accessLabel = access === 'PUBLIC' ? 'Público' : `Acesso: ${access.map((role) => ROLE_LABELS[role]).join(', ')}`;

  return {
    tags: [tag],
    summary: route.summary,
    description: [`**${accessLabel}.**`, route.description].filter(Boolean).join(' '),
    ...(isPublic ? {} : { security: [{ session: [] }] }),
    parameters: [
      ...toParameters(route.params, 'path', toSchema),
      ...toParameters(route.query, 'query', toSchema),
      ...toParameters(route.headers, 'header', toSchema),
    ],
    ...(route.body ? { requestBody: { required: true, content: toContent(route.body, 'input', toSchema) } } : {}),
    responses: {
      [status]: {
        description: response ? 'Sucesso' : 'Sucesso, sem corpo',
        ...(response ? { content: toContent(response, 'output', toSchema) } : {}),
      },
      ...Object.fromEntries(
        expectedErrors(route).map((error) => [
          error,
          jsonContent(ERROR_DESCRIPTIONS[error], toSchema(errorResponse, 'output')),
        ]),
      ),
    },
  };
}

/** Erros que decorrem do formato da rota, mais os que ela declara. */
export function expectedErrors(route: RouteDoc): ErrorStatus[] {
  const errors = new Set<ErrorStatus>(route.errors);
  if (route.params || route.query || route.headers || route.body) errors.add(400);
  if (route.access !== 'PUBLIC') errors.add(401).add(403);
  if (route.params) errors.add(404);
  if (route.body === IMAGE) errors.add(413);
  return [...errors].sort((a, b) => a - b);
}

function toParameters(schema: z.ZodObject | undefined, location: 'path' | 'query' | 'header', toSchema: ToSchema): Json[] {
  if (!schema) return [];
  const { properties = {}, required = [] } = toSchema(schema, 'input') as {
    properties?: Record<string, Json>;
    required?: string[];
  };
  return Object.entries(properties).map(([name, { description, ...property }]) => ({
    name,
    in: location,
    required: location === 'path' || required.includes(name),
    ...(description ? { description } : {}),
    schema: property,
  }));
}

function toContent(body: z.ZodType | typeof IMAGE, io: 'input' | 'output', toSchema: ToSchema): Json {
  if (body !== IMAGE) return { 'application/json': { schema: toSchema(body, io) } };
  return Object.fromEntries(IMAGE_CONTENT_TYPES.map((type) => [type, { schema: { type: 'string', format: 'binary' } }]));
}

function jsonContent(description: string, schema: Json): Json {
  return { description, content: { 'application/json': { schema } } };
}

/** Tira o que só polui a leitura: a regex de um formato conhecido e os limites do inteiro do JavaScript. */
function simplify({ jsonSchema }: { jsonSchema: z.core.JSONSchema.BaseSchema }): void {
  if (jsonSchema.format) delete jsonSchema.pattern;
  if (jsonSchema.maximum === Number.MAX_SAFE_INTEGER) delete jsonSchema.maximum;
  if (jsonSchema.minimum === Number.MIN_SAFE_INTEGER) delete jsonSchema.minimum;
}

/** `#/$defs/Product` -> `#/components/schemas/Product`, em qualquer profundidade. */
function moveRefs(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(moveRefs);
  if (node === null || typeof node !== 'object') return node;
  return Object.fromEntries(
    Object.entries(node).map(([key, value]) => [
      key,
      key === '$ref' && typeof value === 'string' ? value.replace('#/$defs/', '#/components/schemas/') : moveRefs(value),
    ]),
  );
}
