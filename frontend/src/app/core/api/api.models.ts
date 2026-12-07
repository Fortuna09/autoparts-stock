/** Prefixo das rotas da API. Em dev o proxy do Angular encaminha /api para o backend. */
export const API_URL = '/api';

/** Resposta paginada padrão do backend. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PageQuery {
  page: number;
  pageSize: number;
}

/** Período fechado em datas YYYY-MM-DD. */
export interface Period {
  from: string;
  to: string;
}

/** Formato único de erro devolvido pela API. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
