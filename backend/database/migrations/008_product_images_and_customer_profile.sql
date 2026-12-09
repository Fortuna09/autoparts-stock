-- Imagem do produto (enviada pelo admin). Tabela própria: as listagens de produtos continuam
-- leves e a imagem só é lida quando o navegador pede /products/:id/image.
CREATE TABLE product_images (
  product_id   UUID PRIMARY KEY REFERENCES products (id) ON DELETE CASCADE,
  content_type VARCHAR(40) NOT NULL,
  data         BYTEA       NOT NULL,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT product_images_type CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  CONSTRAINT product_images_size CHECK (octet_length(data) BETWEEN 1 AND 2097152)
);

-- Perfil do CLIENTE (loja online): dados que ele mesmo mantém, separados de `users`
-- (que guarda só o necessário para autenticar).
CREATE TABLE customer_profiles (
  user_id    UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  phone      VARCHAR(20),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE customer_avatars (
  user_id      UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  content_type VARCHAR(40) NOT NULL,
  data         BYTEA       NOT NULL,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT customer_avatars_type CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  CONSTRAINT customer_avatars_size CHECK (octet_length(data) BETWEEN 1 AND 1048576)
);
