import { Router, type CookieOptions } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ForbiddenError } from '../../../../shared/domain/errors.js';
import { ACCESS_TOKEN_COOKIE, currentUser, type AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import type { AuthenticateUserUseCase } from '../../application/use-cases/authenticate-user.js';
import type { ChangePasswordUseCase } from '../../application/use-cases/change-password.js';
import type { GetUserProfileUseCase } from '../../application/use-cases/get-user-profile.js';
import type { RegisterUserUseCase } from '../../application/use-cases/register-user.js';
import { changePasswordSchema, loginSchema, registerSchema } from './identity-schemas.js';

export interface AuthRoutesDeps {
  registerUser: RegisterUserUseCase;
  authenticateUser: AuthenticateUserUseCase;
  getUserProfile: GetUserProfileUseCase;
  changePassword: ChangePasswordUseCase;
  guards: AuthGuards;
  allowPublicSignup: boolean;
  secureCookies: boolean;
  sessionTtlMs: number;
}

const tooManyAttempts = {
  error: { code: 'TOO_MANY_REQUESTS', message: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
};

export function createAuthRouter(deps: AuthRoutesDeps): Router {
  const router = Router();

  // Limita força bruta: 10 tentativas de login a cada 15 minutos por IP.
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: tooManyAttempts,
  });
  const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: tooManyAttempts,
  });

  // Cookie httpOnly + SameSite=Strict: o token não fica acessível ao JavaScript (protege
  // contra XSS) e o navegador não o envia em requisições vindas de outros sites (CSRF).
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: deps.secureCookies,
    sameSite: 'strict',
    path: '/api',
  };

  router.post('/register', registerLimiter, async (req, res) => {
    if (!deps.allowPublicSignup) {
      throw new ForbiddenError('O cadastro público está desabilitado. Solicite acesso a um administrador.');
    }
    const input = registerSchema.parse(req.body);
    // O perfil NUNCA vem do cliente: cadastro público sempre cria uma conta de CLIENTE (loja online).
    // Vendedores e administradores só são criados por um administrador.
    const user = await deps.registerUser.execute({ ...input, role: 'CUSTOMER' });
    res.status(201).json(user);
  });

  router.post('/login', loginLimiter, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const { user, accessToken, expiresAt } = await deps.authenticateUser.execute(input);

    res.cookie(ACCESS_TOKEN_COOKIE, accessToken, { ...cookieOptions, maxAge: deps.sessionTtlMs });
    res.json({ user, expiresAt });
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(ACCESS_TOKEN_COOKIE, cookieOptions);
    res.status(204).end();
  });

  router.get('/me', deps.guards.authenticate, async (req, res) => {
    res.json(await deps.getUserProfile.execute(currentUser(req).id));
  });

  // Mesmo limite do login: a senha atual é verificada aqui, então também é alvo de força bruta.
  router.patch('/me/password', loginLimiter, deps.guards.authenticate, async (req, res) => {
    const input = changePasswordSchema.parse(req.body);
    res.json(await deps.changePassword.execute({ ...input, userId: currentUser(req).id }));
  });

  return router;
}
