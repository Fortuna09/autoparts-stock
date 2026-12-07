import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  template: `
    @if (totalPages() > 1) {
      <nav class="pagination" aria-label="Paginação">
        <button class="btn btn-sm" type="button" [disabled]="page() <= 1" (click)="pageChange.emit(page() - 1)">
          Anterior
        </button>
        <span class="muted">Página {{ page() }} de {{ totalPages() }} · {{ total() }} registro(s)</span>
        <button
          class="btn btn-sm"
          type="button"
          [disabled]="page() >= totalPages()"
          (click)="pageChange.emit(page() + 1)"
        >
          Próxima
        </button>
      </nav>
    }
  `,
  styles: `
    .pagination {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 1rem;
      font-size: 0.9rem;
    }
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly total = input(0);
  readonly pageChange = output<number>();
}
