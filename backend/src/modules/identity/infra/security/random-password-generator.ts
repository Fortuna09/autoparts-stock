import { randomInt } from 'node:crypto';
import type { TemporaryPasswordGenerator } from '../../application/ports/temporary-password-generator.js';

// Sem caracteres ambíguos (0/O, 1/l/I): a senha é ditada ou lida em voz alta no balcão.
const LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const ALPHABET = LETTERS + DIGITS;
const LENGTH = 10;

/**
 * Senha temporária aleatória (CSPRNG do Node) que já atende à política de senha forte:
 * sempre contém letras e números.
 */
export class RandomPasswordGenerator implements TemporaryPasswordGenerator {
  generate(): string {
    for (;;) {
      const password = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
      if (/[A-Za-z]/.test(password) && /\d/.test(password)) return password;
    }
  }
}
