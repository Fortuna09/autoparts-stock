/** Escapa curingas do LIKE para que a busca do usuário seja tratada como texto literal. */
export function toContainsPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/** Erro de violação de chave estrangeira (SQLSTATE 23503): referência a algo que não existe. */
export function isForeignKeyViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23503';
}

/** Erro de violação de UNIQUE (SQLSTATE 23505), opcionalmente de uma constraint específica. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const pgError = error as { code?: string; constraint?: string };
  return pgError.code === '23505' && (constraint === undefined || pgError.constraint === constraint);
}
