import type { TemporaryPasswordGenerator } from '../ports/temporary-password-generator.js';
import type { UserDto } from '../user-dto.js';
import type { RegisterUserUseCase } from './register-user.js';

export interface RegisterCustomerAtCounterInput {
  name: string;
  email: string;
}

export interface RegisterCustomerAtCounterOutput {
  customer: UserDto;
  /** Exibida UMA única vez ao vendedor, que a repassa ao cliente. Nunca é gravada em texto puro. */
  temporaryPassword: string;
}

/**
 * Cadastro feito pelo vendedor no balcão, na hora da venda: cria a conta de CLIENTE com uma
 * senha temporária e marca a conta para troca de senha no primeiro acesso à loja online.
 */
export class RegisterCustomerAtCounterUseCase {
  constructor(
    private readonly registerUser: RegisterUserUseCase,
    private readonly passwords: TemporaryPasswordGenerator,
  ) {}

  async execute(input: RegisterCustomerAtCounterInput): Promise<RegisterCustomerAtCounterOutput> {
    const temporaryPassword = this.passwords.generate();
    const customer = await this.registerUser.execute({
      ...input,
      password: temporaryPassword,
      role: 'CUSTOMER',
      mustChangePassword: true,
    });
    return { customer, temporaryPassword };
  }
}
