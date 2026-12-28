import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { CheckoutButton } from './checkout-button';

describe('CheckoutButton', () => {
  let fixture: ComponentFixture<CheckoutButton>;
  const root = () => fixture.nativeElement as HTMLElement;
  const button = () => root().querySelector('button')!;

  /** Começa a animação e devolve uma função que diz se ela já terminou. */
  async function launch(): Promise<() => Promise<boolean>> {
    let finished = false;
    void fixture.componentInstance.launch().then(() => (finished = true));
    fixture.detectChanges();
    return async () => {
      await Promise.resolve();
      return finished;
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    fixture = TestBed.createComponent(CheckoutButton);
    fixture.componentRef.setInput('label', 'Finalizar compra');
    fixture.componentRef.setInput('busyLabel', 'Finalizando...');
    fixture.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

  it('só mostra o carrinho depois da confirmação, e não aceita outro clique', async () => {
    expect(button().textContent).toContain('Finalizar compra');
    expect(root().querySelector('.cart')).toBeNull();

    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    expect(button().disabled).toBe(true);
    expect(root().querySelector('.cart')).toBeNull();

    await launch();
    expect(root().querySelector('.cart')).not.toBeNull();
    expect(button().disabled).toBe(true);
  });

  it('termina quando o carrinho sai do botão, não quando uma roda para', async () => {
    const isFinished = await launch();

    root().querySelector('.wheel')!.dispatchEvent(new Event('animationend', { bubbles: true }));
    expect(await isFinished()).toBe(false);

    root().querySelector('.cart')!.dispatchEvent(new Event('animationend', { bubbles: true }));
    expect(await isFinished()).toBe(true);
  });

  it('não prende a compra se a animação não rodar', async () => {
    const isFinished = await launch();

    vi.advanceTimersByTime(2000);

    expect(await isFinished()).toBe(true);
  });

  it('não espera se a pessoa sair da tela, antes ou durante a animação', async () => {
    const isFinished = await launch();
    fixture.destroy();
    expect(await isFinished()).toBe(true);

    await expect(fixture.componentInstance.launch()).resolves.toBeUndefined();
  });
});
