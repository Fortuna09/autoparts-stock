import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../shared/domain/errors.js';
import { createAvatar } from './avatar.js';
import { normalizePhone } from '../../../shared/domain/phone.js';
import { createGoal, toGoalMonth } from './goal.js';

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

describe('foto do vendedor', () => {
  it('aceita PNG e JPEG reais', () => {
    expect(createAvatar('image/png', PNG_HEADER).contentType).toBe('image/png');
    expect(createAvatar('image/jpeg; charset=binary', JPEG_HEADER).contentType).toBe('image/jpeg');
  });

  it('recusa tipo não suportado, arquivo vazio ou grande demais', () => {
    expect(() => createAvatar('image/gif', PNG_HEADER)).toThrow(/PNG, JPEG ou WEBP/);
    expect(() => createAvatar('image/svg+xml', Buffer.from('<svg/>'))).toThrow(/PNG, JPEG ou WEBP/);
    expect(() => createAvatar('image/png', Buffer.alloc(0))).toThrow(/Nenhuma imagem/);
    expect(() => createAvatar('image/png', Buffer.concat([PNG_HEADER, Buffer.alloc(1024 * 1024)]))).toThrow(/1 MB/);
  });

  it('confere a assinatura binária: um texto "fantasiado" de PNG é recusado', () => {
    expect(() => createAvatar('image/png', Buffer.from('<script>alert(1)</script>'))).toThrow(/não é uma imagem/);
    expect(() => createAvatar('image/jpeg', PNG_HEADER)).toThrow(ValidationError);
  });
});

describe('telefone', () => {
  it('aceita formatos comuns e normaliza espaços', () => {
    expect(normalizePhone('(11)  98888-7777')).toBe('(11) 98888-7777');
    expect(normalizePhone('+55 11 98888 7777')).toBe('+55 11 98888 7777');
    expect(normalizePhone('  ')).toBeNull();
  });

  it('recusa letras e números curtos demais', () => {
    expect(() => normalizePhone('ligue 9999')).toThrow(/Telefone inválido/);
    expect(() => normalizePhone('98888-7777')).toThrow(/DDD/);
  });
});

describe('meta mensal', () => {
  it('normaliza o mês para o dia 1', () => {
    expect(toGoalMonth('2026-12')).toBe('2026-12-01');
    expect(toGoalMonth('2026-01-01')).toBe('2026-01-01');
    expect(() => toGoalMonth('2026-13')).toThrow(/AAAA-MM/);
    expect(() => toGoalMonth('2026-12-15')).toThrow(ValidationError);
  });

  it('exige valor positivo em centavos', () => {
    const base = { employeeId: 'e1', month: '2026-12', setBy: 'admin' };
    expect(createGoal({ ...base, targetCents: 5_000_000 }).month).toBe('2026-12-01');
    expect(() => createGoal({ ...base, targetCents: 0 })).toThrow(/positivo/);
    expect(() => createGoal({ ...base, targetCents: 10.5 })).toThrow(ValidationError);
  });
});
