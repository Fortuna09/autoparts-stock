import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import type { PasswordHasher } from '../../application/ports/password-hasher.js';

const PREFIX = 'scrypt';
const KEY_LENGTH = 64;
const SALT_BYTES = 16;
// N=2^14, r=8, p=1: parâmetros recomendados para login interativo (~16 MB de memória por hash).
const DEFAULT_OPTIONS = { N: 16_384, r: 8, p: 1 } as const;

function deriveKey(password: string, salt: Buffer, keyLength: number, options: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

/**
 * Hash de senha com scrypt (nativo do Node, sem dependências nativas para compilar).
 * Formato armazenado: scrypt$N$r$p$salt$hash — autodescritivo, permite trocar
 * parâmetros no futuro sem invalidar as senhas antigas.
 */
export class ScryptPasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    const { N, r, p } = DEFAULT_OPTIONS;
    const key = await deriveKey(plain, salt, KEY_LENGTH, DEFAULT_OPTIONS);
    return [PREFIX, N, r, p, salt.toString('base64url'), key.toString('base64url')].join('$');
  }

  async verify(plain: string, stored: string): Promise<boolean> {
    const [prefix, n, r, p, saltB64, keyB64] = stored.split('$');
    if (prefix !== PREFIX || !n || !r || !p || !saltB64 || !keyB64) return false;

    const expected = Buffer.from(keyB64, 'base64url');
    const actual = await deriveKey(plain, Buffer.from(saltB64, 'base64url'), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    });
    // Comparação em tempo constante: evita vazar informação pelo tempo de resposta.
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
