import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import type { TokenService } from '../../application/ports/token-service.js';
import { USER_ROLES, type AuthenticatedUser } from '../../domain/auth.js';
import { UnauthorizedError } from '../../domain/errors.js';

const ISSUER = 'autoparts-api';
const ALGORITHM = 'HS256';

const payloadSchema = z.object({
  sub: z.string().min(1),
  name: z.string(),
  email: z.string(),
  role: z.enum(USER_ROLES),
});

export class JoseTokenService implements TokenService {
  private readonly key: Uint8Array;
  readonly ttlMs: number;

  constructor(
    secret: string,
    private readonly ttlMinutes: number,
  ) {
    this.key = new TextEncoder().encode(secret);
    this.ttlMs = ttlMinutes * 60 * 1000;
  }

  sign(user: AuthenticatedUser): Promise<string> {
    return new SignJWT({ name: user.name, email: user.email, role: user.role })
      .setProtectedHeader({ alg: ALGORITHM })
      .setSubject(user.id)
      .setIssuer(ISSUER)
      .setIssuedAt()
      .setExpirationTime(`${this.ttlMinutes}m`)
      .sign(this.key);
  }

  async verify(token: string): Promise<AuthenticatedUser> {
    try {
      // `algorithms` fixo evita o clássico ataque de troca de algoritmo ("alg": "none").
      const { payload } = await jwtVerify(token, this.key, { issuer: ISSUER, algorithms: [ALGORITHM] });
      const claims = payloadSchema.parse(payload);
      return { id: claims.sub, name: claims.name, email: claims.email, role: claims.role };
    } catch {
      throw new UnauthorizedError('Sessão inválida ou expirada.');
    }
  }
}
