/**
 * A API trabalha SEMPRE em centavos inteiros (evita erros de ponto flutuante).
 * O usuário digita reais; a conversão acontece só na borda (formulário).
 */
export function reaisToCents(reais: number): number {
  return Math.round(reais * 100);
}

export function centsToReais(cents: number): number {
  return cents / 100;
}
