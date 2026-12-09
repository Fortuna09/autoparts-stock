import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { EmployeeRepository } from '../../domain/employee-repository.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

export class GetEmployeeUseCase {
  constructor(private readonly employees: EmployeeRepository) {}

  async execute(employeeId: string): Promise<EmployeeDto> {
    const employee = await this.employees.findById(employeeId);
    if (!employee) throw new NotFoundError('Funcionário');
    return toEmployeeDto(employee);
  }

  /** Cadastro de funcionário do vendedor logado (a tela de venda mostra nome e comissão). */
  async byUserId(userId: string): Promise<EmployeeDto> {
    const employee = await this.employees.findByUserId(userId);
    if (!employee) throw new NotFoundError('Funcionário vinculado ao seu login');
    return toEmployeeDto(employee);
  }
}
