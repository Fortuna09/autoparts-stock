import { Component, linkedSignal, model } from '@angular/core';
import { form, FormField, FormRoot, required, validate } from '@angular/forms/signals';
import type { Period } from '@core/api/api.models';
import { FieldErrors } from '@shared/components/field-errors/field-errors';
import { currentMonth, lastDays } from '@shared/utils/period';

/**
 * Filtro de período reutilizável com two-way binding: <app-period-filter [(period)]="period" />.
 * O usuário edita um RASCUNHO; o período "oficial" só muda quando o form é válido e aplicado.
 */
@Component({
  selector: 'app-period-filter',
  imports: [FormField, FormRoot, FieldErrors],
  templateUrl: './period-filter.html',
})
export class PeriodFilter {
  readonly period = model.required<Period>();

  protected readonly presets = { last7: lastDays(7), last30: lastDays(30), month: currentMonth() };

  /** Rascunho reinicia sempre que o período oficial muda (ex.: clique num atalho). */
  protected readonly draft = linkedSignal(() => ({ ...this.period() }));

  protected readonly periodForm = form(
    this.draft,
    (path) => {
      required(path.from, { message: 'Informe a data inicial.' });
      required(path.to, { message: 'Informe a data final.' });
      validate(path.to, ({ value, valueOf }) =>
        value() && valueOf(path.from) && value() < valueOf(path.from)
          ? { kind: 'invalidRange', message: 'A data final deve ser igual ou posterior à inicial.' }
          : undefined,
      );
    },
    {
      submission: {
        action: async (field) => {
          this.period.set({ ...field().value() });
          return undefined;
        },
      },
    },
  );
}
