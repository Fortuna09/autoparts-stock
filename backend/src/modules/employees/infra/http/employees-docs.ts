import { z } from 'zod';
import { STAFF_ROLES } from '../../../../shared/domain/auth.js';
import { cents, dateTime, IMAGE, imageVersion, pageOf, type ModuleDocs } from '../../../../shared/infra/http/api-docs/route-docs.js';
import { idParamSchema } from '../../../../shared/infra/http/schemas.js';
import type { EmployeeDto, SalesGoalDto } from '../../application/employee-dto.js';
import {
  createEmployeeSchema,
  goalMonthParamSchema,
  grantLoginSchema,
  listEmployeesQuerySchema,
  setGoalSchema,
  updateEmployeeSchema,
  updateMyProfileSchema,
} from './employees-routes.js';

const employee = z
  .strictObject({
    id: z.uuid(),
    name: z.string(),
    email: z.string().nullable(),
    commissionRate: z.number().describe('Comissão em porcentagem (5 = 5%).'),
    active: z.boolean(),
    hiredAt: z.iso.date(),
    hasLogin: z.boolean().describe('true = tem login de vendedor; o e-mail é o login.'),
    phone: z.string().nullable(),
    avatarVersion: imageVersion,
    createdAt: dateTime,
  })
  .meta({ id: 'Employee' }) satisfies z.ZodType<EmployeeDto>;

const goals = z.array(
  z
    .strictObject({ month: z.string().describe('AAAA-MM'), targetCents: cents, updatedAt: dateTime })
    .meta({ id: 'SalesGoal' }),
) satisfies z.ZodType<SalesGoalDto[]>;

export const employeesDocs: ModuleDocs = {
  tag: 'Funcionários',
  description: 'Vendedores, comissão e metas (admin) e o perfil do próprio vendedor (`/me`).',
  routes: [
    {
      method: 'get',
      path: '/',
      summary: 'Lista funcionários',
      access: ['ADMIN'],
      query: listEmployeesQuerySchema,
      response: pageOf(employee),
    },
    {
      method: 'post',
      path: '/',
      summary: 'Cadastra um funcionário',
      description: 'Com `password`, já cria o login de vendedor (exige e-mail).',
      access: ['ADMIN'],
      body: createEmployeeSchema,
      status: 201,
      response: employee,
      errors: [409],
    },
    { method: 'get', path: '/me', summary: 'Meu cadastro de vendedor', access: ['SELLER'], response: employee, errors: [404] },
    {
      method: 'patch',
      path: '/me',
      summary: 'Altera o próprio telefone',
      access: ['SELLER'],
      body: updateMyProfileSchema,
      response: employee,
      errors: [404],
    },
    {
      method: 'put',
      path: '/me/avatar',
      summary: 'Envia a própria foto',
      access: ['SELLER'],
      body: IMAGE,
      response: employee,
      errors: [404],
    },
    { method: 'delete', path: '/me/avatar', summary: 'Remove a própria foto', access: ['SELLER'], response: employee, errors: [404] },
    { method: 'get', path: '/{id}', summary: 'Detalhe do funcionário', access: ['ADMIN'], params: idParamSchema, response: employee },
    {
      method: 'put',
      path: '/{id}',
      summary: 'Altera um funcionário',
      access: ['ADMIN'],
      params: idParamSchema,
      body: updateEmployeeSchema,
      response: employee,
      errors: [409, 422],
    },
    {
      method: 'post',
      path: '/{id}/login',
      summary: 'Libera o login de vendedor',
      access: ['ADMIN'],
      params: idParamSchema,
      body: grantLoginSchema,
      status: 201,
      response: employee,
      errors: [409, 422],
    },
    {
      method: 'get',
      path: '/{id}/avatar',
      summary: 'Foto do funcionário',
      description: 'O vendedor só vê a própria foto.',
      access: STAFF_ROLES,
      params: idParamSchema,
      response: IMAGE,
    },
    {
      method: 'get',
      path: '/{id}/goals',
      summary: 'Metas mensais (últimas 24)',
      access: ['ADMIN'],
      params: idParamSchema,
      response: goals,
    },
    {
      method: 'put',
      path: '/{id}/goals/{month}',
      summary: 'Define ou remove a meta do mês',
      description: '`targetCents: null` remove a meta. Devolve a lista atualizada.',
      access: ['ADMIN'],
      params: idParamSchema.extend(goalMonthParamSchema.shape),
      body: setGoalSchema,
      response: goals,
    },
  ],
};
