import { Router } from 'express';
import { rawImageBody, sendImage, uploadedBytes } from '../../../../shared/infra/http/image-response.js';
import { AVATAR_MAX_BYTES } from '../../domain/avatar.js';
import type { SalesGoalsUseCase } from '../../application/use-cases/sales-goals.js';
import type { SellerProfileUseCase } from '../../application/use-cases/seller-profile.js';
import { z } from 'zod';
import { STAFF_ROLES } from '../../../../shared/domain/auth.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { currentUser, type AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { idParamSchema, pageQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { CreateEmployeeUseCase } from '../../application/use-cases/create-employee.js';
import type { GetEmployeeUseCase } from '../../application/use-cases/get-employee.js';
import type { GrantSellerLoginUseCase } from '../../application/use-cases/grant-seller-login.js';
import type { ListEmployeesUseCase } from '../../application/use-cases/list-employees.js';
import type { UpdateEmployeeUseCase } from '../../application/use-cases/update-employee.js';

const commissionRate = z.number().min(0).max(100);
const email = z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.')).nullish();
const password = z.string().min(8, 'A senha deve ter ao menos 8 caracteres.').max(72);

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  commissionRate,
  hiredAt: z.iso.date().optional(),
  /** Senha inicial do login de vendedor (opcional: sem ela, o funcionário fica sem acesso). */
  password: password.nullish(),
});

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email,
  commissionRate: commissionRate.optional(),
  active: z.boolean().optional(),
});

export const grantLoginSchema = z.object({ password });

export const updateMyProfileSchema = z.object({
  phone: z.string().trim().max(20).nullable(),
});

export const goalMonthParamSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês inválido. Use o formato AAAA-MM.'),
});

/** `targetCents: null` remove a meta do mês. */
export const setGoalSchema = z.object({
  targetCents: z.number().int('A meta deve estar em centavos (inteiro).').positive().nullable(),
});

export const listEmployeesQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  includeInactive: z.stringbool().optional().describe('`true` = inclui os desativados.'),
});

export interface EmployeesRoutesDeps {
  createEmployee: CreateEmployeeUseCase;
  updateEmployee: UpdateEmployeeUseCase;
  getEmployee: GetEmployeeUseCase;
  listEmployees: ListEmployeesUseCase;
  grantSellerLogin: GrantSellerLoginUseCase;
  sellerProfile: SellerProfileUseCase;
  salesGoals: SalesGoalsUseCase;
  guards: AuthGuards;
}

export function createEmployeesRouter(deps: EmployeesRoutesDeps): Router {
  const router = Router();
  const adminOnly = deps.guards.authorize('ADMIN');

  router.use(deps.guards.authenticate, deps.guards.authorize(...STAFF_ROLES));

  // Lista e detalhe de funcionários são do admin: um vendedor não vê dados dos colegas
  // (contato, comissão). Ele acessa só o próprio cadastro em "/me".
  router.get('/', adminOnly, async (req, res) => {
    res.json(await deps.listEmployees.execute(listEmployeesQuerySchema.parse(req.query)));
  });

  // ---------- Perfil do vendedor logado ----------
  // Rotas "/me" declaradas ANTES de "/:id" para "me" não ser lido como id.
  const sellerOnly = deps.guards.authorize('SELLER');

  router.get('/me', sellerOnly, async (req, res) => {
    res.json(await deps.sellerProfile.get(currentUser(req).id));
  });

  // O vendedor edita só o contato; nome, e-mail e comissão são do admin.
  router.patch('/me', sellerOnly, async (req, res) => {
    const { phone } = updateMyProfileSchema.parse(req.body);
    res.json(await deps.sellerProfile.updateContact(currentUser(req).id, phone));
  });

  // Foto enviada como binário puro (Content-Type: image/png|jpeg|webp), sem multipart.
  router.put('/me/avatar', sellerOnly, rawImageBody(AVATAR_MAX_BYTES), async (req, res) => {
    const contentType = req.get('content-type') ?? '';
    res.json(await deps.sellerProfile.setAvatar(currentUser(req).id, contentType, uploadedBytes(req.body)));
  });

  router.delete('/me/avatar', sellerOnly, async (req, res) => {
    res.json(await deps.sellerProfile.removeAvatar(currentUser(req).id));
  });

  router.get('/:id', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.getEmployee.execute(id));
  });

  // Foto: o admin vê a de qualquer funcionário; o vendedor, só a própria.
  // A URL leva ?v=<versão>, então pode ficar em cache no navegador.
  router.get('/:id/avatar', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const viewer = currentUser(req);
    if (viewer.role !== 'ADMIN' && (await deps.sellerProfile.get(viewer.id)).id !== id) {
      throw new NotFoundError('Foto');
    }
    sendImage(res, await deps.sellerProfile.getAvatar(id));
  });

  // ---------- Metas mensais (admin) ----------
  router.get('/:id/goals', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.salesGoals.list(id));
  });

  router.put('/:id/goals/:month', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const { month } = goalMonthParamSchema.parse(req.params);
    const { targetCents } = setGoalSchema.parse(req.body);
    res.json(await deps.salesGoals.set({ employeeId: id, month, targetCents, actorId: currentUser(req).id }));
  });

  router.post('/', adminOnly, async (req, res) => {
    res.status(201).json(await deps.createEmployee.execute(createEmployeeSchema.parse(req.body)));
  });

  router.put('/:id', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.updateEmployee.execute(id, updateEmployeeSchema.parse(req.body)));
  });

  // Libera o login de vendedor para um funcionário que ainda não tem acesso.
  router.post('/:id/login', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const { password: initialPassword } = grantLoginSchema.parse(req.body);
    res.status(201).json(await deps.grantSellerLogin.execute(id, initialPassword));
  });

  return router;
}
