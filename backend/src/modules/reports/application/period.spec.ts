import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../../shared/domain/errors.js';
import { resolvePeriod } from './period.js';

describe('resolvePeriod', () => {
  it('usa o mês corrente até hoje quando nada é informado', () => {
    expect(resolvePeriod({}, '2026-12-07')).toEqual({ from: '2026-12-01', to: '2026-12-07' });
  });

  it('respeita o período informado', () => {
    expect(resolvePeriod({ from: '2026-11-01', to: '2026-11-30' }, '2026-12-07')).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
    });
  });

  it('rejeita período invertido ou maior que um ano', () => {
    expect(() => resolvePeriod({ from: '2026-12-10', to: '2026-12-01' }, '2026-12-07')).toThrow(ValidationError);
    expect(() => resolvePeriod({ from: '2024-01-01', to: '2026-01-01' }, '2026-12-07')).toThrow(/366/);
  });
});
