import { ValidationError } from '../../../shared/domain/errors.js';

/** Regra de negócio de senha forte — fonte da verdade, independente da validação do front. */
export function assertStrongPassword(password: string): void {
  const problems: string[] = [];
  if (password.length < 8) problems.push('ter ao menos 8 caracteres');
  if (password.length > 72) problems.push('ter no máximo 72 caracteres');
  if (!/[A-Za-z]/.test(password)) problems.push('conter ao menos uma letra');
  if (!/\d/.test(password)) problems.push('conter ao menos um número');

  if (problems.length > 0) {
    throw new ValidationError(`A senha deve ${problems.join(', ')}.`);
  }
}
