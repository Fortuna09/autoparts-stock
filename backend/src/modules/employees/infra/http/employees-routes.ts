import { Router } from 'express';
import { z } from 'zod';
import { STAFF_ROLES } from '../../../../shared/domain/auth.js';
import type { AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { idParamSchema, pageQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { CreateEmployeeUseCase } from '../../application/use-cases/create-employee.js';
import type { GetEmployeeUseCase } from '../../application/use-cases/get-employee.js';
import type { ListEmployeesUseCase } from '../../application/use-cases/list-employees.js';
import type { UpdateEmployeeUseCase } from '../../application/use-cases/update-employee.js';

const commissionRate = z.number().min(0).max(100);
const email = z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.')).nullish();

const createEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  commissionRate,
  hiredAt: z.iso.date().optional(),
});

const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email,
  commissionRate: commissionRate.optional(),
  active: z.boolean().optional(),
});

const listEmployeesQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  includeInactive: z.stringbool().optional(),
});

export interface EmployeesRoutesDeps {
  createEmployee: CreateEmployeeUseCase;
  updateEmployee: UpdateEmployeeUseCase;
  getEmployee: GetEmployeeUseCase;
  listEmployees: ListEmployeesUseCase;
  guards: AuthGuards;
}

export function createEmployeesRouter(deps: EmployeesRoutesDeps): Router {
  const router = Router();
  const adminOnly = deps.guards.authorize('ADMIN');

  router.use(deps.guards.authenticate, deps.guards.authorize(...STAFF_ROLES));

  // Admin e vendedor listam funcionários (necessário para registrar uma venda).
  router.get('/', async (req, res) => {
    res.json(await deps.listEmployees.execute(listEmployeesQuerySchema.parse(req.query)));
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

  return router;
}
