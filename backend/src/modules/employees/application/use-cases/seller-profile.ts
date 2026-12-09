import { NotFoundError } from '../../../../shared/domain/errors.js';
import { createAvatar, type Avatar } from '../../domain/avatar.js';
import type { Employee } from '../../domain/employee.js';
import type { EmployeeAvatarRepository, EmployeeRepository } from '../../domain/employee-repository.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

/**
 * O que o PRÓPRIO vendedor mantém no perfil: telefone/WhatsApp e foto.
 * Sempre resolvido pelo login (userId) — um vendedor nunca edita o perfil de outro.
 */
export class SellerProfileUseCase {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly avatars: EmployeeAvatarRepository,
  ) {}

  async get(userId: string): Promise<EmployeeDto> {
    return toEmployeeDto(await this.mine(userId));
  }

  async updateContact(userId: string, phone: string | null): Promise<EmployeeDto> {
    const employee = await this.mine(userId);
    employee.updateContact(phone);
    await this.employees.update(employee);
    return toEmployeeDto(employee);
  }

  async setAvatar(userId: string, contentType: string, data: Buffer): Promise<EmployeeDto> {
    const employee = await this.mine(userId);
    // Valida tipo, tamanho e a assinatura binária ANTES de gravar.
    await this.avatars.save(employee.id, createAvatar(contentType, data));
    return toEmployeeDto((await this.employees.findById(employee.id))!);
  }

  async removeAvatar(userId: string): Promise<EmployeeDto> {
    const employee = await this.mine(userId);
    await this.avatars.remove(employee.id);
    return toEmployeeDto((await this.employees.findById(employee.id))!);
  }

  /** Foto de qualquer funcionário (exibida para a equipe da loja). */
  async getAvatar(employeeId: string): Promise<Avatar> {
    const avatar = await this.avatars.find(employeeId);
    if (!avatar) throw new NotFoundError('Foto');
    return avatar;
  }

  private async mine(userId: string): Promise<Employee> {
    const employee = await this.employees.findByUserId(userId);
    if (!employee) throw new NotFoundError('Funcionário vinculado ao seu login');
    return employee;
  }
}
