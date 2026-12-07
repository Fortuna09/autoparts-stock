/**
 * Porta (interface) para operações atômicas.
 * Os casos de uso dependem DESTA abstração — nunca do PostgreSQL diretamente.
 */
export interface UnitOfWork {
  run<T>(work: () => Promise<T>): Promise<T>;
}
