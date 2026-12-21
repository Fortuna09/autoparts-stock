import type { HttpModule } from '../../app.js';
import type { UnitOfWork } from '../../shared/application/ports/unit-of-work.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import type { SellerAccountsGateway } from './application/ports/seller-accounts.js';
import { SellerDirectory } from './application/seller-directory.js';
import { CreateEmployeeUseCase } from './application/use-cases/create-employee.js';
import { GetEmployeeUseCase } from './application/use-cases/get-employee.js';
import { GrantSellerLoginUseCase } from './application/use-cases/grant-seller-login.js';
import { ListEmployeesUseCase } from './application/use-cases/list-employees.js';
import { UpdateEmployeeUseCase } from './application/use-cases/update-employee.js';
import { createEmployeesRouter } from './infra/http/employees-routes.js';
import { employeesDocs } from './infra/http/employees-docs.js';
import { PgImageStore } from '../../shared/infra/database/pg-image-store.js';
import { PgEmployeeRepository } from './infra/persistence/pg-employee-repository.js';
import { PgSalesGoalRepository } from './infra/persistence/pg-sales-goal-repository.js';
import { SalesGoalsUseCase } from './application/use-cases/sales-goals.js';
import { SellerProfileUseCase } from './application/use-cases/seller-profile.js';

export interface EmployeesModuleDeps {
  db: Database;
  uow: UnitOfWork;
  guards: AuthGuards;
  /** Logins de vendedor (implementado pelo módulo de identidade). */
  accounts: SellerAccountsGateway;
}

export interface EmployeesModule {
  http: HttpModule[];
  /** API pública consumida pelo módulo de vendas. */
  sellerDirectory: SellerDirectory;
}

export function createEmployeesModule({ db, uow, guards, accounts }: EmployeesModuleDeps): EmployeesModule {
  const employees = new PgEmployeeRepository(db);
  const avatars = new PgImageStore(db, 'employee_avatars', 'employee_id');
  const goals = new PgSalesGoalRepository(db);

  const router = createEmployeesRouter({
    createEmployee: new CreateEmployeeUseCase(uow, employees, accounts),
    updateEmployee: new UpdateEmployeeUseCase(uow, employees, accounts),
    getEmployee: new GetEmployeeUseCase(employees),
    listEmployees: new ListEmployeesUseCase(employees),
    grantSellerLogin: new GrantSellerLoginUseCase(uow, employees, accounts),
    sellerProfile: new SellerProfileUseCase(employees, avatars),
    salesGoals: new SalesGoalsUseCase(employees, goals),
    guards,
  });

  return {
    http: [{ basePath: '/employees', router, docs: employeesDocs }],
    sellerDirectory: new SellerDirectory(employees),
  };
}
