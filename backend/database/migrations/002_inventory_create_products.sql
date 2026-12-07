-- Módulo inventory: catálogo de peças e histórico (livro-razão) de movimentações de estoque.
CREATE TABLE products (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku            VARCHAR(40)  NOT NULL,
  name           VARCHAR(160) NOT NULL,
  description    TEXT,
  category       VARCHAR(80)  NOT NULL,
  brand          VARCHAR(80),
  price_cents    INTEGER      NOT NULL,
  cost_cents     INTEGER      NOT NULL,
  stock_quantity INTEGER      NOT NULL DEFAULT 0,
  min_stock      INTEGER      NOT NULL DEFAULT 0,
  active         BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT products_sku_unique          UNIQUE (sku),
  CONSTRAINT products_price_non_negative  CHECK (price_cents >= 0),
  CONSTRAINT products_cost_non_negative   CHECK (cost_cents >= 0),
  CONSTRAINT products_min_stock_positive  CHECK (min_stock >= 0),
  -- Última linha de defesa contra estoque negativo, mesmo que alguma regra falhe no código.
  CONSTRAINT products_stock_non_negative  CHECK (stock_quantity >= 0)
);

CREATE INDEX products_category_idx ON products (category);

CREATE TYPE stock_movement_type AS ENUM ('IN', 'OUT', 'SALE', 'SALE_CANCEL');

CREATE TABLE stock_movements (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    UUID                NOT NULL REFERENCES products (id),
  type          stock_movement_type NOT NULL,
  quantity      INTEGER             NOT NULL, -- delta com sinal: +entrada / -saída
  balance_after INTEGER             NOT NULL,
  reason        VARCHAR(255),
  -- Referência genérica (ex.: id da venda). Sem FK de propósito: o estoque não conhece vendas.
  reference_id  UUID,
  -- FK entre módulos: aceitável no monólito; remover ao extrair para microserviço.
  user_id       UUID REFERENCES users (id),
  created_at    TIMESTAMPTZ         NOT NULL DEFAULT now(),

  CONSTRAINT stock_movements_quantity_not_zero CHECK (quantity <> 0),
  CONSTRAINT stock_movements_balance_positive  CHECK (balance_after >= 0)
);

CREATE INDEX stock_movements_product_idx ON stock_movements (product_id, created_at DESC);
