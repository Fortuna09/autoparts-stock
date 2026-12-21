import { z } from 'zod';
import { STAFF_ROLES, USER_ROLES } from '../../../../shared/domain/auth.js';
import { dateTime, IMAGE, imageVersion, pageOf, type ModuleDocs } from '../../../../shared/infra/http/api-docs/route-docs.js';
import { idParamSchema } from '../../../../shared/infra/http/schemas.js';
import type { AuthenticateUserOutput } from '../../application/use-cases/authenticate-user.js';
import type { CustomerProfileDto } from '../../application/use-cases/customer-profile.js';
import type { RegisterCustomerAtCounterOutput } from '../../application/use-cases/register-customer-at-counter.js';
import type { UserDto } from '../../application/user-dto.js';
import { updateProfileSchema } from './customer-profile-routes.js';
import {
  changePasswordSchema,
  createCustomerSchema,
  createUserSchema,
  listCustomersQuerySchema,
  listUsersQuerySchema,
  loginSchema,
  registerSchema,
  updateUserSchema,
} from './identity-schemas.js';

const user = z
  .strictObject({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
    role: z.enum(USER_ROLES),
    active: z.boolean(),
    mustChangePassword: z.boolean().describe('true = entrou com senha temporária e precisa trocá-la.'),
    createdAt: dateTime,
  })
  .meta({ id: 'User' }) satisfies z.ZodType<UserDto>;

const customerProfile = z
  .strictObject({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    avatarVersion: imageVersion,
    mustChangePassword: z.boolean(),
    createdAt: dateTime,
  })
  .meta({ id: 'CustomerProfile' }) satisfies z.ZodType<CustomerProfileDto>;

export const authDocs: ModuleDocs = {
  tag: 'Autenticação',
  description: 'Cadastro de cliente, login por cookie e troca de senha.',
  routes: [
    {
      method: 'post',
      path: '/register',
      summary: 'Cria uma conta de cliente',
      description: 'O perfil nunca vem do corpo: cadastro público sempre cria `CUSTOMER`. Limite de 20 por hora por IP.',
      access: 'PUBLIC',
      body: registerSchema,
      status: 201,
      response: user,
      errors: [403, 409, 429],
    },
    {
      method: 'post',
      path: '/login',
      summary: 'Entra e recebe o cookie de sessão',
      description: 'Grava o cookie `httpOnly`; o token não aparece na resposta. Limite de 10 tentativas a cada 15 minutos por IP.',
      access: 'PUBLIC',
      body: loginSchema,
      response: z.strictObject({ user, expiresAt: dateTime }) satisfies z.ZodType<Omit<AuthenticateUserOutput, 'accessToken'>>,
      errors: [401, 403, 429],
    },
    { method: 'post', path: '/logout', summary: 'Sai e apaga o cookie de sessão', access: 'PUBLIC', status: 204 },
    { method: 'get', path: '/me', summary: 'Usuário da sessão atual', access: USER_ROLES, response: user, errors: [404] },
    {
      method: 'patch',
      path: '/me/password',
      summary: 'Troca a própria senha',
      access: USER_ROLES,
      body: changePasswordSchema,
      response: user,
      errors: [404, 422, 429],
    },
  ],
};

export const usersDocs: ModuleDocs = {
  tag: 'Usuários',
  description: 'Gestão de contas. Vendedores nascem no cadastro de funcionários.',
  routes: [
    { method: 'get', path: '/', summary: 'Lista usuários', access: ['ADMIN'], query: listUsersQuerySchema, response: pageOf(user) },
    {
      method: 'post',
      path: '/',
      summary: 'Cria um administrador',
      access: ['ADMIN'],
      body: createUserSchema,
      status: 201,
      response: user,
      errors: [409],
    },
    {
      method: 'patch',
      path: '/{id}',
      summary: 'Altera nome, perfil ou situação',
      description: 'O admin não pode rebaixar nem desativar a si mesmo.',
      access: ['ADMIN'],
      params: idParamSchema,
      body: updateUserSchema,
      response: user,
      errors: [422],
    },
  ],
};

export const customersDocs: ModuleDocs = {
  tag: 'Clientes (balcão)',
  description: 'Busca e cadastro rápido de clientes na hora da venda.',
  routes: [
    { method: 'get', path: '/', summary: 'Busca clientes', access: STAFF_ROLES, query: listCustomersQuerySchema, response: pageOf(user) },
    {
      method: 'post',
      path: '/',
      summary: 'Cria a conta do cliente com senha temporária',
      description: 'A senha temporária aparece só nesta resposta.',
      access: STAFF_ROLES,
      body: createCustomerSchema,
      status: 201,
      response: z.strictObject({
        customer: user,
        temporaryPassword: z.string(),
      }) satisfies z.ZodType<RegisterCustomerAtCounterOutput>,
      errors: [409],
    },
  ],
};

export const customerProfileDocs: ModuleDocs = {
  tag: 'Loja: perfil',
  description: 'Dados e foto do próprio cliente.',
  routes: [
    { method: 'get', path: '/', summary: 'Meu perfil', access: ['CUSTOMER'], response: customerProfile, errors: [404] },
    {
      method: 'patch',
      path: '/',
      summary: 'Altera nome ou telefone',
      access: ['CUSTOMER'],
      body: updateProfileSchema,
      response: customerProfile,
      errors: [404],
    },
    { method: 'get', path: '/avatar', summary: 'Minha foto', access: ['CUSTOMER'], response: IMAGE, errors: [404] },
    {
      method: 'put',
      path: '/avatar',
      summary: 'Envia a foto (até 1 MB)',
      access: ['CUSTOMER'],
      body: IMAGE,
      response: customerProfile,
      errors: [404],
    },
    { method: 'delete', path: '/avatar', summary: 'Remove a foto', access: ['CUSTOMER'], response: customerProfile, errors: [404] },
  ],
};
