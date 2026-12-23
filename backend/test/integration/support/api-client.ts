import type { ErrorResponseBody } from '../../../src/shared/infra/http/error-handler.js';
import { assertMatchesDocs } from './api-contract.js';

export type ApiError = ErrorResponseBody['error'];

export interface ApiResponse<T> {
  status: number;
  /** Corpo de sucesso. Em respostas 4xx/5xx, use `error`. */
  body: T;
  error: ApiError | null;
  setCookie: string | null;
}

/**
 * Cliente HTTP mínimo (fetch nativo do Node) para falar com a API de verdade, pela rede.
 * Guarda o cookie de sessão como o navegador faria: `login()` devolve um cliente autenticado.
 * Toda resposta é conferida com a documentação da API (ver api-contract.ts).
 */
export class ApiClient {
  constructor(
    private readonly baseUrl: string,
    private readonly cookie?: string,
  ) {}

  get<T = unknown>(path: string) {
    return this.request<T>('GET', path);
  }

  post<T = unknown>(path: string, body?: unknown, headers?: Record<string, string>) {
    return this.request<T>('POST', path, body, headers);
  }

  put<T = unknown>(path: string, body: unknown) {
    return this.request<T>('PUT', path, body);
  }

  patch<T = unknown>(path: string, body: unknown) {
    return this.request<T>('PATCH', path, body);
  }

  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<ApiResponse<T>> {
    const response = await fetch(this.baseUrl + path, {
      method,
      headers: {
        ...headers,
        'content-type': 'application/json',
        ...(this.cookie ? { cookie: this.cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const text = await response.text();
    const json: unknown = text ? JSON.parse(text) : null;
    assertMatchesDocs(method, path, response.status, json);
    const failed = response.status >= 400;

    return {
      status: response.status,
      body: (failed ? null : json) as T,
      error: failed ? ((json as ErrorResponseBody | null)?.error ?? null) : null,
      setCookie: response.headers.get('set-cookie'),
    };
  }

  /** Envia um corpo binário (ex.: upload de foto) com o Content-Type informado. */
  async sendBinary<T>(method: string, path: string, data: Uint8Array, contentType: string): Promise<ApiResponse<T>> {
    const response = await fetch(this.baseUrl + path, {
      method,
      headers: { 'content-type': contentType, ...(this.cookie ? { cookie: this.cookie } : {}) },
      body: data,
    });
    const text = await response.text();
    const json: unknown = text ? JSON.parse(text) : null;
    assertMatchesDocs(method, path, response.status, json);
    const failed = response.status >= 400;
    return {
      status: response.status,
      body: (failed ? null : json) as T,
      error: failed ? ((json as ErrorResponseBody | null)?.error ?? null) : null,
      setCookie: response.headers.get('set-cookie'),
    };
  }

  /** GET que devolve os bytes crus (ex.: imagem), sem tentar ler JSON. */
  async getBinary(path: string): Promise<{ status: number; contentType: string | null; data: Buffer }> {
    const response = await fetch(this.baseUrl + path, {
      headers: this.cookie ? { cookie: this.cookie } : {},
    });
    return {
      status: response.status,
      contentType: response.headers.get('content-type'),
      data: Buffer.from(await response.arrayBuffer()),
    };
  }

  delete<T = unknown>(path: string) {
    return this.request<T>('DELETE', path);
  }

  /** Faz login e devolve um novo cliente que envia o cookie de sessão em toda requisição. */
  async login(email: string, password: string): Promise<ApiClient> {
    const response = await this.post('/auth/login', { email, password });
    const sessionCookie = response.setCookie?.split(';')[0];
    if (response.status !== 200 || !sessionCookie) {
      throw new Error(`Login de ${email} falhou com status ${response.status}.`);
    }
    return new ApiClient(this.baseUrl, sessionCookie);
  }
}
