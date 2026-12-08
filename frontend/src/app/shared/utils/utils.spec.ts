import { HttpErrorResponse } from '@angular/common/http';
import { getErrorMessage } from '@core/api/api-error';
import { toQueryParams } from '@core/api/query-params';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { centsToReais, reaisToCents } from './money';

describe('money', () => {
  it('converte reais em centavos sem erro de ponto flutuante', () => {
    expect(reaisToCents(0.1 + 0.2)).toBe(30);
    expect(reaisToCents(4899.9)).toBe(489_990);
    expect(centsToReais(38_990)).toBe(389.9);
  });
});

describe('CentsPipe', () => {
  it('formata centavos como moeda brasileira', () => {
    expect(new CentsPipe().transform(489_900).replace(/\s/g, ' ')).toBe('R$ 4.899,00');
    expect(new CentsPipe().transform(null)).toBe('—');
  });
});

describe('toQueryParams', () => {
  it('remove filtros vazios', () => {
    expect(toQueryParams({ page: 1, search: '', lowStock: false, category: 'Rodas', x: null })).toEqual({
      page: 1,
      category: 'Rodas',
    });
  });
});

describe('getErrorMessage', () => {
  it('usa a mensagem padronizada da API e anexa os detalhes', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { error: { code: 'BUSINESS_RULE', message: 'Estoque insuficiente.', details: { problems: ['"Roda": disponível 1.'] } } },
    });
    expect(getErrorMessage(error)).toBe('Estoque insuficiente. "Roda": disponível 1.');
  });

  it('explica quando a API está fora do ar', () => {
    expect(getErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('Não foi possível conectar');
  });
});
