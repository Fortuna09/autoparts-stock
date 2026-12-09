import { Router } from 'express';
import { z } from 'zod';
import { STAFF_ROLES } from '../../../../shared/domain/auth.js';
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

const createEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  commissionRate,
  hiredAt: z.iso.date().optional(),
  /** Senha inicial do login de vendedor (opcional: sem ela, o funcionário fica sem acesso). */
  password: password.nullish(),
});

const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email,
  commissionRate: commissionRate.optional(),
  active: z.boolean().optional(),
});

const grantLoginSchema = z.object({ password });

const listEmployeesQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  includeInactive: z.stringbool().optional(),
});

export interface EmployeesRoutesDeps {
  createEmployee: CreateEmployeeUseCase;
  updateEmployee: UpdateEmployeeUseCase;
  getEmployee: GetEmployeeUseCase;
  listEmployees: ListEmployeesUseCase;
  grantSellerLogin: GrantSellerLoginUseCase;
  guards: AuthGuards;
}

export function createEmployeesRouter(deps: EmployeesRoutesDeps): Router {
  const router = Router();
  const adminOnly = deps.guards.authorize('ADMIN');

  router.use(deps.guards.authenticate, deps.guards.authorize(...STAFF_ROLES));

  // Admin e vendedor listam funcionários (filtros de vendas e relatórios).
  router.get('/', async (req, res) => {
    res.json(await deps.listEmployees.execute(listEmployeesQuerySchema.parse(req.query)));
  });

  // Vendedor logado: o próprio cadastro (nome e comissão exibidos na tela de venda).
  // Declarada ANTES de "/:id" para "me" não ser lido como id.
  router.get('/me', deps.guards.authorize('SELLER'), async (req, res) => {
    res.json(await deps.getEmployee.byUserId(currentUser(req).id));
  });

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.getEmployee.execute(id));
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
