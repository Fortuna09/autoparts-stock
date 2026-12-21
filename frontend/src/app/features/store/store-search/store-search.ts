import { Component, effect, inject, linkedSignal, untracked } from '@angular/core';
import { debounce, form, FormField, FormRoot, maxLength } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { CATALOG_PATH, StoreLocation } from '../store-location.service';

interface SearchModel {
  term: string;
}

/**
 * Busca do cabeçalho (Signal Forms). Enter leva à página de produtos com `?busca=`; já estando
 * nela, filtra enquanto digita. A URL é a fonte da verdade: o campo acompanha quando ela muda.
 */
@Component({
  selector: 'app-store-search',
  imports: [FormField, FormRoot],
  templateUrl: './store-search.html',
  styleUrl: './store-search.css',
})
export class StoreSearch {
  private readonly router = inject(Router);
  private readonly location = inject(StoreLocation);

  /** Volta ao termo da URL a cada navegação; se já é o mesmo, devolve o próprio objeto (sem reescrever o campo). */
  protected readonly model = linkedSignal<string, SearchModel>({
    source: this.location.url,
    computation: (_url, previous) => {
      const term = untracked(this.location.search);
      return previous?.value.term.trim() === term ? previous.value : { term };
    },
  });

  protected readonly searchForm = form(
    this.model,
    (path) => {
      maxLength(path.term, 100);
      debounce(path.term, 350);
    },
    {
      // O submit marca os campos como tocados, o que aplica na hora o texto ainda em debounce.
      submission: { action: () => this.search(this.model().term.trim()) },
    },
  );

  constructor() {
    effect(() => {
      const term = this.model().term.trim();
      untracked(() => {
        if (this.location.isCatalog() && term !== this.location.search()) void this.search(term, true);
      });
    });
  }

  private async search(term: string, typing = false): Promise<undefined> {
    const onCatalog = this.location.isCatalog();
    await this.router.navigate([CATALOG_PATH], {
      queryParams: { busca: term || null },
      // Na página de produtos mantém a categoria, o carro e o seletor aberto (#carro).
      queryParamsHandling: onCatalog ? 'merge' : null,
      preserveFragment: onCatalog,
      // Digitando, não cria uma entrada no histórico a cada letra.
      replaceUrl: typing,
    });
    return undefined;
  }
}
