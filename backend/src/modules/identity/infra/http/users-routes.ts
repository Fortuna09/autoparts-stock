import { Router } from 'express';
import { currentUser, type AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { idParamSchema } from '../../../../shared/infra/http/schemas.js';
import type { ListUsersUseCase } from '../../application/use-cases/list-users.js';
import type { RegisterUserUseCase } from '../../application/use-cases/register-user.js';
import type { UpdateUserUseCase } from '../../application/use-cases/update-user.js';
import { createUserSchema, listUsersQuerySchema, updateUserSchema } from './identity-schemas.js';

export interface UsersRoutesDeps {
  listUsers: ListUsersUseCase;
  registerUser: RegisterUserUseCase;
  updateUser: UpdateUserUseCase;
  guards: AuthGuards;
}

/** Gestão de usuários — exclusivo para administradores. */
export function createUsersRouter(deps: UsersRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate, deps.guards.authorize('ADMIN'));

  router.get('/', async (req, res) => {
    res.json(await deps.listUsers.execute(listUsersQuerySchema.parse(req.query)));
  });

  router.post('/', async (req, res) => {
    const user = await deps.registerUser.execute(createUserSchema.parse(req.body));
    res.status(201).json(user);
  });

  router.patch('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const changes = updateUserSchema.parse(req.body);
    res.json(await deps.updateUser.execute({ ...changes, userId: id, actorId: currentUser(req).id }));
  });

  return router;
}
