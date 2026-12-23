import { z } from 'zod';
import type { UserRole } from '../../../domain/auth.js';
import type { Page } from '../../../application/pagination.js';
import type { ErrorResponseBody } from '../error-handler.js';

/** Corpo ou resposta binária de imagem (PNG, JPEG ou WEBP), sem multipart. */
export const IMAGE = 'image';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 422 | 429;

/**
 * Descrição de uma rota para o Swagger. A entrada (`params`, `query`, `headers`, `body`) usa os MESMOS
 * schemas zod que validam a requisição, então a documentação não tem como ficar para trás.
 */
export interface RouteDoc {
  method: HttpMethod;
  /** Relativo ao `basePath` do módulo, no formato OpenAPI: `/{id}/image`. */
  path: string;
  summary: string;
  description?: string;
  access: 'PUBLIC' | readonly UserRole[];
  params?: z.ZodObject;
  query?: z.ZodObject;
  headers?: z.ZodObject;
  body?: z.ZodType | typeof IMAGE;
  /** Status de sucesso (padrão 200). */
  status?: 200 | 201 | 204;
  /** Corpo da resposta de sucesso; ausente = sem corpo. */
  response?: z.ZodType | typeof IMAGE;
  /** Erros além dos que o gerador já inclui sozinho (400, 401, 403, 404 e 413 quando se aplicam). */
  errors?: readonly ErrorStatus[];
}

/** Documentação de um router: vira uma seção (tag) no Swagger. */
export interface ModuleDocs {
  tag: string;
  description: string;
  routes: readonly RouteDoc[];
}

// ---------- Peças reutilizadas nas respostas ----------

export const dateTime = z.iso.datetime();
/** Dinheiro sempre em centavos, inteiro. */
export const cents = z.number().int().describe('Valor em centavos (inteiro).');
export const imageVersion = z.number().int().nullable().describe('Versão da imagem para `?v=`; null = sem imagem.');

/** Página de resultados, igual em todas as listagens. */
export function pageOf<T extends z.ZodType>(item: T) {
  return z.strictObject({
    items: z.array(item),
    total: z.number().int(),
    page: z.number().int(),
    pageSize: z.number().int(),
    totalPages: z.number().int(),
  }) satisfies z.ZodType<Page<z.output<T>>>;
}

export const errorResponse = z
  .strictObject({
    error: z.strictObject({
      code: z.string().describe('Identificador estável do erro, ex.: VALIDATION, NOT_FOUND.'),
      message: z.string().describe('Mensagem pronta para mostrar ao usuário.'),
      details: z.unknown().optional().describe('Detalhes por campo ou por item, quando houver.'),
    }),
  })
  .meta({ id: 'Error' }) satisfies z.ZodType<ErrorResponseBody>;
