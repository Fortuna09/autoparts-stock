import type { UnitOfWork } from '../../application/ports/unit-of-work.js';
import type { Database } from './database.js';

export class PgUnitOfWork implements UnitOfWork {
  constructor(private readonly db: Database) {}

  run<T>(work: () => Promise<T>): Promise<T> {
    return this.db.transaction(work);
  }
}
