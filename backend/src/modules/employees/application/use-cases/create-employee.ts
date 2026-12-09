import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import { ValidationError } from '../../../../shared/domain/errors.js';
import { Employee, type CreateEmployeeProps } from '../../domain/employee.js';
import type { EmployeeRepository } from '../../domain/employee-repository.js';
import type { SellerAccountsGateway } from '../ports/seller-accounts.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

export interface CreateEmployeeInput extends Omit<CreateEmployeeProps, 'userId'> {
  /** Informada => cria também o login de vendedor (e-mail do funcionário + esta senha inicial). */
  password?: string | null;
}

/** Cadastro de funcionário pelo admin — opcionalmente já com o login de vendedor. */
export class CreateEmployeeUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly employees: EmployeeRepository,
    private readonly accounts: SellerAccountsGateway,
  ) {}

  async execute({ password, ...input }: CreateEmployeeInput): Promise<EmployeeDto> {
    if (!password) {
      const employee = Employee.create(input);
      await this.employees.create(employee);
      return toEmployeeDto(employee);
    }

    if (!input.email) {
      throw new ValidationError('Informe o e-mail: ele será o login do vendedor.');
    }
    const email = input.email;

    // Login + funcionário na MESMA transação: nunca sobra um login sem funcionário (ou vice-versa).
    return this.uow.run(async () => {
      const account = await this.accounts.createSellerAccount({ name: input.name, email, password });
      const employee = Employee.create({ ...input, userId: account.id });
      await this.employees.create(employee);
      return toEmployeeDto(employee);
    });
  }
}
