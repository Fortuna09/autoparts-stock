import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { StoreSearch } from './store-search';

/** O campo vive no layout, fora das páginas: aqui ele é renderizado ao lado do router-outlet. */
@Component({ template: '' })
class EmptyPage {}

describe('StoreSearch', () => {
  async function setup(url: string) {
    TestBed.configureTestingModule({
      imports: [StoreSearch],
      providers: [
        provideRouter([
          { path: 'store', component: EmptyPage },
          { path: 'store/products', component: EmptyPage },
        ]),
      ],
    });
    const fixture = TestBed.createComponent(StoreSearch);
    await RouterTestingHarness.create(url);
    await fixture.whenStable();

    const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;
    const type = (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const submit = async () => {
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    return { fixture, input, type, submit, router: TestBed.inject(Router) };
  }

  it('Enter na página inicial leva à lista de produtos, sem esperar o debounce', async () => {
    const { type, submit, router } = await setup('/store');
    type('  disco ');
    await submit();
    expect(router.url).toBe('/store/products?busca=disco');
  });

  it('na lista de produtos mantém a categoria e o carro escolhidos', async () => {
    const { type, submit, router } = await setup('/store/products?categoria=Freios&carro=gol');
    type('disco');
    await submit();
    expect(router.parseUrl(router.url).queryParams).toEqual({ busca: 'disco', categoria: 'Freios', carro: 'gol' });
  });

  it('acompanha a URL: mostra o termo do link e limpa quando ele sai', async () => {
    const { fixture, input, router } = await setup('/store/products?busca=filtro');
    expect(input.value).toBe('filtro');

    await router.navigateByUrl('/store/products');
    await fixture.whenStable();
    expect(input.value).toBe('');
  });
});
