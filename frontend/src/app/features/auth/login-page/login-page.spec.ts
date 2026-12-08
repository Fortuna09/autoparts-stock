import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LoginPage } from './login-page';

describe('LoginPage (Signal Forms)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  function createForm() {
    const fixture = TestBed.createComponent(LoginPage);
    // Acesso a membro protegido apenas no teste.
    return fixture.componentInstance['loginForm'];
  }

  it('começa inválido, com erros de obrigatoriedade', () => {
    const loginForm = createForm();
    expect(loginForm().valid()).toBe(false);
    expect(loginForm.email().errors().map((error) => error.kind)).toContain('required');
  });

  it('valida o formato do e-mail', () => {
    const loginForm = createForm();
    loginForm.email().value.set('nao-e-email');
    expect(loginForm.email().errors().map((error) => error.kind)).toContain('email');
  });

  it('fica válido com e-mail e senha preenchidos — o modelo é atualizado junto', () => {
    const loginForm = createForm();
    loginForm.email().value.set('admin@autoparts.local');
    loginForm.password().value.set('qualquer-senha');

    expect(loginForm().valid()).toBe(true);
    expect(loginForm().value()).toEqual({ email: 'admin@autoparts.local', password: 'qualquer-senha' });
  });
});
