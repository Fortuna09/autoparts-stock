import { Router } from 'express';
import { z } from 'zod';
import { currentUser, type AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { rawImageBody, sendImage, uploadedBytes } from '../../../../shared/infra/http/image-response.js';
import { CUSTOMER_AVATAR_MAX_BYTES, type CustomerProfileUseCase } from '../../application/use-cases/customer-profile.js';

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe o nome (mín. 2 caracteres).').max(120).optional(),
    phone: z.string().trim().max(20).nullable().optional(),
  })
  .refine((data) => data.name !== undefined || data.phone !== undefined, {
    message: 'Informe ao menos um campo para atualizar.',
  });

export interface CustomerProfileRoutesDeps {
  customerProfile: CustomerProfileUseCase;
  guards: AuthGuards;
}

/** Perfil do cliente da loja online — sempre o PRÓPRIO (`/store/profile`). */
export function createCustomerProfileRouter(deps: CustomerProfileRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate, deps.guards.authorize('CUSTOMER'));

  router.get('/', async (req, res) => {
    res.json(await deps.customerProfile.get(currentUser(req).id));
  });

  router.patch('/', async (req, res) => {
    res.json(await deps.customerProfile.update(currentUser(req).id, updateProfileSchema.parse(req.body)));
  });

  // A foto do cliente só é servida para ele mesmo: não há rota por id.
  router.get('/avatar', async (req, res) => {
    sendImage(res, await deps.customerProfile.getAvatar(currentUser(req).id));
  });

  router.put('/avatar', rawImageBody(CUSTOMER_AVATAR_MAX_BYTES), async (req, res) => {
    const contentType = req.get('content-type') ?? '';
    res.json(await deps.customerProfile.setAvatar(currentUser(req).id, contentType, uploadedBytes(req.body)));
  });

  router.delete('/avatar', async (req, res) => {
    res.json(await deps.customerProfile.removeAvatar(currentUser(req).id));
  });

  return router;
}
