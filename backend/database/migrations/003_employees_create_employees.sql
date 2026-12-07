-- Módulo employees: vendedores da loja e suas taxas de comissão.
CREATE TABLE employees (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(120)  NOT NULL,
  email           VARCHAR(160),
  commission_rate NUMERIC(5, 2) NOT NULL DEFAULT 5.00, -- percentual: 5.00 = 5%
  active          BOOLEAN       NOT NULL DEFAULT TRUE,
  hired_at        DATE          NOT NULL DEFAULT CURRENT_DATE,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT employees_email_unique     UNIQUE (email),
  CONSTRAINT employees_commission_range CHECK (commission_rate BETWEEN 0 AND 100)
);
