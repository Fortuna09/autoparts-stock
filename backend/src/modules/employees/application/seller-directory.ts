import type { EmployeeRepository } from '../domain/employee-repository.js';

export interface SellerInfo {
  id: string;
  name: string;
  commissionRate: number;
}

/**
 * API PÚBLICA do módulo de funcionários para outros módulos (ex.: vendas).
 * Outros módulos nunca acessam o repositório ou as tabelas de employees diretamente;
 * se este módulo virar um microserviço, só esta classe precisa virar um client HTTP.
 */
export class SellerDirectory {
  constructor(private readonly employees: EmployeeRepository) {}

  async findActiveSeller(employeeId: string): Promise<SellerInfo | null> {
    const employee = await this.employees.findById(employeeId);
    if (!employee || !employee.active) return null;
    return { id: employee.id, name: employee.name, commissionRate: employee.commissionRate };
  }

  /** Vendedor (funcionário ativo) ligado a um login. */
  async findActiveSellerByUserId(userId: string): Promise<SellerInfo | null> {
    const employee = await this.employees.findByUserId(userId);
    if (!employee || !employee.active) return null;
    return { id: employee.id, name: employee.name, commissionRate: employee.commissionRate };
  }
}
