import type { HttpModule } from '../../app.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import { SellerDirectory } from './application/seller-directory.js';
import { CreateEmployeeUseCase } from './application/use-cases/create-employee.js';
import { GetEmployeeUseCase } from './application/use-cases/get-employee.js';
import { ListEmployeesUseCase } from './application/use-cases/list-employees.js';
import { UpdateEmployeeUseCase } from './application/use-cases/update-employee.js';
import { createEmployeesRouter } from './infra/http/employees-routes.js';
import { PgEmployeeRepository } from './infra/persistence/pg-employee-repository.js';

export interface EmployeesModuleDeps {
  db: Database;
  guards: AuthGuards;
}

export interface EmployeesModule {
  http: HttpModule[];
  /** API pública consumida pelo módulo de vendas. */
  sellerDirectory: SellerDirectory;
}

export function createEmployeesModule({ db, guards }: EmployeesModuleDeps): EmployeesModule {
  const employees = new PgEmployeeRepository(db);

  const router = createEmployeesRouter({
    createEmployee: new CreateEmployeeUseCase(employees),
    updateEmployee: new UpdateEmployeeUseCase(employees),
    getEmployee: new GetEmployeeUseCase(employees),
    listEmployees: new ListEmployeesUseCase(employees),
    guards,
  });

  return {
    http: [{ basePath: '/employees', router }],
    sellerDirectory: new SellerDirectory(employees),
  };
}
