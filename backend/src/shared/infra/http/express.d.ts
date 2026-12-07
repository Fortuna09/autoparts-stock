import type { AuthenticatedUser } from '../../domain/auth.js';

// Augmentation do Express: adiciona `req.user` tipado em toda a aplicação.
declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
