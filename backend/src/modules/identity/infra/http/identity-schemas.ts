import { z } from 'zod';
import { USER_ROLES } from '../../../../shared/domain/auth.js';
import { pageQuerySchema } from '../../../../shared/infra/http/schemas.js';

const name = z.string().trim().min(2, 'Informe o nome (mín. 2 caracteres).').max(120);
const email = z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.').max(160));
const password = z.string().min(8, 'A senha deve ter ao menos 8 caracteres.').max(72);

export const registerSchema = z.object({ name, email, password });

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Informe o e-mail.'),
  password: z.string().min(1, 'Informe a senha.'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual.'),
  newPassword: password,
});

/**
 * A gestão de usuários cria apenas ADMINISTRADORES: vendedores nascem no cadastro de
 * funcionários (login ligado à comissão) e clientes, no cadastro público ou no balcão.
 */
export const createUserSchema = registerSchema.extend({
  role: z.literal('ADMIN', { error: 'Aqui só são criados administradores. Vendedores são cadastrados em Funcionários.' }).default('ADMIN'),
});

export const updateUserSchema = z
  .object({
    name: name.optional(),
    role: z.enum(USER_ROLES).optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Informe ao menos um campo para atualizar.',
  });

export const listUsersQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  role: z.enum(USER_ROLES).optional(),
});

/** Cadastro rápido de cliente no balcão: a senha é gerada pelo sistema, não informada. */
export const createCustomerSchema = z.object({ name, email });

export const listCustomersQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
});
