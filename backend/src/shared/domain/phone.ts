import { ValidationError } from './errors.js';

/**
 * Telefone/WhatsApp (vendedor e cliente). Aceita formatos comuns:
 * "(11) 98888-7777", "+55 11 98888 7777", "11988887777". Vazio vira null.
 */
export function normalizePhone(phone: string | null | undefined): string | null {
  const value = phone?.trim().replace(/\s+/g, ' ');
  if (!value) return null;
  const digits = value.replace(/\D/g, '');
  if (!/^\+?[\d\s().-]+$/.test(value) || digits.length < 10 || digits.length > 13 || value.length > 20) {
    throw new ValidationError('Telefone inválido. Use DDD + número, ex.: (11) 98888-7777.');
  }
  return value;
}
