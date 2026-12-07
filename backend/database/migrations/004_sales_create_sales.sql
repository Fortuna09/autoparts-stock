-- Módulo sales: vendas, itens vendidos e comissão do vendedor.
CREATE TYPE sale_status AS ENUM ('COMPLETED', 'CANCELLED');

CREATE TABLE sales (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- FKs entre módulos: aceitáveis no monólito; remover ao extrair para microserviço.
  employee_id      UUID          NOT NULL REFERENCES employees (id),
  created_by       UUID          NOT NULL REFERENCES users (id),
  -- Snapshots: o histórico não muda se o nome ou a taxa do vendedor mudarem depois.
  seller_name      VARCHAR(120)  NOT NULL,
  commission_rate  NUMERIC(5, 2) NOT NULL,
  customer_name    VARCHAR(120),
  status           sale_status   NOT NULL DEFAULT 'COMPLETED',
  total_cents      BIGINT        NOT NULL,
  commission_cents BIGINT        NOT NULL,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
  cancelled_at     TIMESTAMPTZ,
  cancelled_by     UUID REFERENCES users (id),
  cancel_reason    VARCHAR(255),

  CONSTRAINT sales_total_non_negative      CHECK (total_cents >= 0),
  CONSTRAINT sales_commission_non_negative CHECK (commission_cents >= 0),
  CONSTRAINT sales_cancel_consistency      CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL))
);

CREATE INDEX sales_created_at_idx ON sales (created_at DESC);
CREATE INDEX sales_employee_idx   ON sales (employee_id, created_at);
CREATE INDEX sales_created_by_idx ON sales (created_by, created_at);

CREATE TABLE sale_items (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id          UUID         NOT NULL REFERENCES sales (id) ON DELETE CASCADE,
  product_id       UUID         NOT NULL REFERENCES products (id),
  sku              VARCHAR(40)  NOT NULL,
  product_name     VARCHAR(160) NOT NULL,
  quantity         INTEGER      NOT NULL,
  unit_price_cents INTEGER      NOT NULL,
  subtotal_cents   BIGINT       NOT NULL,

  CONSTRAINT sale_items_unique_product  UNIQUE (sale_id, product_id),
  CONSTRAINT sale_items_quantity_positive CHECK (quantity > 0),
  CONSTRAINT sale_items_price_non_negative CHECK (unit_price_cents >= 0),
  CONSTRAINT sale_items_subtotal_matches  CHECK (subtotal_cents = quantity::bigint * unit_price_cents)
);

CREATE INDEX sale_items_product_idx ON sale_items (product_id);
