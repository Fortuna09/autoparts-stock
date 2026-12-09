import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import { BusinessRuleError, NotFoundError } from '../../../../shared/domain/errors.js';
import type { EmployeeRepository } from '../../domain/employee-repository.js';
import type { SellerAccountsGateway } from '../ports/seller-accounts.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

/** Dá acesso ao sistema a um funcionário já cadastrado (ex.: funcionários anteriores ao login). */
export class GrantSellerLoginUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly employees: EmployeeRepository,
    private readonly accounts: SellerAccountsGateway,
  ) {}

  async execute(employeeId: string, password: string): Promise<EmployeeDto> {
    return this.uow.run(async () => {
      const employee = await this.employees.findById(employeeId);
      if (!employee) throw new NotFoundError('Funcionário');
      if (employee.hasLogin) {
        throw new BusinessRuleError('Este funcionário já tem acesso ao sistema.');
      }
      if (!employee.email) {
        throw new BusinessRuleError('Cadastre o e-mail do funcionário antes: ele será o login.');
      }
      if (!employee.active) {
        throw new BusinessRuleError('Reative o funcionário antes de liberar o acesso.');
      }

      const account = await this.accounts.createSellerAccount({
        name: employee.name,
        email: employee.email,
        password,
      });
      employee.linkLogin(account.id);
      await this.employees.update(employee);
      return toEmployeeDto(employee);
    });
  }
}
