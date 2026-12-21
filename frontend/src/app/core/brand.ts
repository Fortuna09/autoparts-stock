export interface SocialLink {
  label: string;
  url: string;
}

export interface Brand {
  /** Nome por extenso (títulos das páginas, direitos autorais). */
  name: string;
  /** Como a marca é escrita no logotipo. */
  wordmark: string;
  tagline: string;
  /** Redes sociais do rodapé. Vazio = a coluna "Acompanhe" não aparece. */
  social: SocialLink[];
}

/** Marca da loja online e das telas de login. Para trocar o nome, basta mudar aqui. */
export const BRAND: Brand = {
  name: 'AutoParts',
  wordmark: 'autoparts.',
  tagline: 'Peças e acessórios para o seu carro.',
  social: [],
};
