/** Gera senhas temporárias (porta: nos testes de unidade entra um gerador previsível). */
export interface TemporaryPasswordGenerator {
  generate(): string;
}
