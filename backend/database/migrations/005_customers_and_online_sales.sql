-- Três perfis de acesso: ADMIN (gestão), SELLER (balcão) e CUSTOMER (loja online).
-- RENAME VALUE preserva todos os usuários existentes: quem era STANDARD passa a ser SELLER.
ALTER TYPE user_role RENAME VALUE 'STANDARD' TO 'SELLER';
ALTER TYPE user_role ADD VALUE 'CUSTOMER';

-- Contas criadas pelo vendedor no balcão nascem com senha temporária: o cliente é
-- convidado a trocá-la no primeiro acesso à loja.
ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

-- Canal da venda: STORE (balcão, com vendedor e comissão) ou ONLINE (o próprio cliente
-- finaliza o carrinho; não há vendedor e, portanto, não há comissão).
CREATE TYPE sale_channel AS ENUM ('STORE', 'ONLINE');

ALTER TABLE sales
  ADD COLUMN channel     sale_channel NOT NULL DEFAULT 'STORE',
  -- Conta do cliente (opcional no balcão, obrigatória online). FK entre módulos, como as demais.
  ADD COLUMN customer_id UUID REFERENCES users (id),
  ALTER COLUMN employee_id DROP NOT NULL,
  ALTER COLUMN seller_name DROP NOT NULL,
  ADD CONSTRAINT sales_store_has_seller     CHECK ((channel = 'STORE') = (employee_id IS NOT NULL)),
  ADD CONSTRAINT sales_online_has_customer  CHECK (channel = 'STORE' OR customer_id IS NOT NULL),
  ADD CONSTRAINT sales_online_no_commission CHECK (channel = 'STORE' OR commission_cents = 0);

CREATE INDEX sales_customer_idx ON sales (customer_id, created_at DESC);
