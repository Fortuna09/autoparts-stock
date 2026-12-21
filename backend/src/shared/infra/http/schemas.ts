import { z } from 'zod';

/** Schemas reutilizáveis de validação de entrada HTTP. */
export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).describe('Página, a partir de 1.'),
  pageSize: z.coerce.number().int().min(1).max(100).default(20).describe('Itens por página (máximo 100).'),
});

export const idParamSchema = z.object({
  id: z.uuid('Identificador inválido.'),
});

/** Período opcional em formato YYYY-MM-DD (usado em listagens e relatórios). */
export const periodQuerySchema = z.object({
  from: z.iso.date().optional().describe('Data inicial (AAAA-MM-DD).'),
  to: z.iso.date().optional().describe('Data final, incluída (AAAA-MM-DD).'),
});
