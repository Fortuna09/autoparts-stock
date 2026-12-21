import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, type AppErrorKind } from '../../domain/errors.js';

const STATUS_BY_KIND: Record<AppErrorKind, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  BUSINESS_RULE: 422,
};

/** Formato único de erro da API — o front-end tipa isso como `ApiError`. */
export interface ErrorResponseBody {
  error: { code: string; message: string; details?: unknown };
}

interface PgLikeError {
  code: string;
  detail?: string;
}

function isPgError(err: unknown): err is PgLikeError {
  return typeof err === 'object' && err !== null && 'code' in err && 'severity' in err;
}

/** Erro do leitor de corpo do Express; `limit` é o limite daquela rota, em bytes. */
function isPayloadTooLarge(err: unknown): err is { type: 'entity.too.large'; limit: number } {
  return typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.too.large';
}

function formatBytes(bytes: number): string {
  const kilobytes = bytes / 1024;
  return kilobytes >= 1024 ? `${kilobytes / 1024} MB` : `${kilobytes} kB`;
}

function send(res:Parameters<ErrorRequestHandler>[2], status: number, body: ErrorResponseBody) {
  res.status(status).json(body);
}

export const notFoundHandler: RequestHandler = (req, res) => {
  send(res, 404, {
    error: { code: 'ROUTE_NOT_FOUND', message: `Rota ${req.method} ${req.path} não encontrada.` },
  });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    send(res, 400, {
      error: {
        code: 'VALIDATION',
        message: 'Dados inválidos.',
        details: err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
      },
    });
    return;
  }

  if (err instanceof AppError) {
    send(res, STATUS_BY_KIND[err.kind], {
      error: { code: err.kind, message: err.message, details: err.details },
    });
    return;
  }

  // JSON malformado no corpo da requisição (lançado pelo express.json()).
  if (typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.parse.failed') {
    send(res, 400, { error: { code: 'INVALID_JSON', message: 'JSON inválido no corpo da requisição.' } });
    return;
  }

  // Corpo acima do limite (foto ou JSON): o Express recusa antes de a rota rodar.
  if (isPayloadTooLarge(err)) {
    const message = `O conteúdo enviado é grande demais. O máximo é ${formatBytes(err.limit)}.`;
    send(res, 413, { error: { code: 'PAYLOAD_TOO_LARGE', message } });
    return;
  }

  // Última linha de defesa: constraints do banco que escaparam das regras de domínio.
  if (isPgError(err)) {
    if (err.code === '23505') {
      send(res, 409, { error: { code: 'CONFLICT', message: 'Registro duplicado.' } });
      return;
    }
    if (err.code === '23503' || err.code === '23514') {
      send(res, 422, { error: { code: 'BUSINESS_RULE', message: 'Operação viola uma regra de integridade.' } });
      return;
    }
  }

  // Nunca vazamos stack trace ou mensagem interna para o cliente.
  console.error('[unhandled-error]', err);
  send(res, 500, { error: { code: 'INTERNAL', message: 'Erro interno do servidor.' } });
};
