import { HttpErrorResponse } from '@angular/common/http';
import type { ValidationError } from '@angular/forms/signals';
import type { ApiErrorBody } from './api.models';

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ApiErrorBody).error?.message === 'string'
  );
}

/** Extrai detalhes úteis (erros do zod ou lista de problemas de estoque) para exibir ao usuário. */
function detailMessages(details: unknown): string[] {
  if (Array.isArray(details)) {
    return details
      .map((detail) => (typeof detail?.message === 'string' ? detail.message : null))
      .filter((message): message is string => message !== null);
  }
  if (typeof details === 'object' && details !== null && 'problems' in details) {
    const problems = (details as { problems: unknown }).problems;
    return Array.isArray(problems) ? problems.filter((p): p is string => typeof p === 'string') : [];
  }
  return [];
}

/** Converte qualquer erro de requisição em uma mensagem amigável. */
export function getErrorMessage(error: unknown, fallback = 'Não foi possível concluir a operação.'): string {
  if (error instanceof HttpErrorResponse) {
    // 0 = sem resposta (CORS/rede); 502/503/504 = proxy do dev server sem backend atrás.
    if ([0, 502, 503, 504].includes(error.status)) {
      return 'Não foi possível conectar à API. Verifique se o backend está em execução.';
    }
    if (isApiErrorBody(error.error)) {
      const { message, details } = error.error.error;
      const extra = detailMessages(details);
      return extra.length > 0 ? `${message} ${extra.join(' ')}` : message;
    }
  }
  return fallback;
}

/**
 * Erro de servidor no formato do Signal Forms: retornado pela `submission.action`,
 * aparece em `form().errors()` igual a um erro de validação local.
 */
export function toServerError(error: unknown): ValidationError {
  return { kind: 'server', message: getErrorMessage(error) };
}
