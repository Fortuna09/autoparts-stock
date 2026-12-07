type QueryValue = string | number | boolean | null | undefined;

/** Remove filtros vazios/falsos para gerar uma query string limpa (?page=1&search=led). */
export function toQueryParams(filters: object): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(filters) as [string, QueryValue][]) {
    if (value === null || value === undefined || value === '' || value === false) continue;
    params[key] = value;
  }
  return params;
}
