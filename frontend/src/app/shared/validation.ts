/**
 * O validador `email()` do Angular segue o HTML5 e aceita "nome@dominio" sem ponto.
 * O backend exige domínio com ponto — usamos a mesma regra aqui para o erro aparecer antes do envio.
 */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const EMAIL_PATTERN_MESSAGE = 'Informe um e-mail completo, ex.: nome@empresa.com.';

/** Mesma política de senha do backend: letras e números. */
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).+$/;
