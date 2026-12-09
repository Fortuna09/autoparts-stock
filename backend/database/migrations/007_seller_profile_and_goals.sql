-- Perfil do vendedor: contato e foto (editados pelo próprio vendedor) e metas mensais (pelo admin).

ALTER TABLE employees ADD COLUMN phone VARCHAR(20);

-- Foto em tabela própria: a linha de employees continua leve nas listagens e a imagem só é
-- lida quando alguém pede /employees/:id/avatar. Guardada no banco (BYTEA) para não depender
-- de disco do servidor; o tamanho é limitado na API e aqui.
CREATE TABLE employee_avatars (
  employee_id  UUID PRIMARY KEY REFERENCES employees (id) ON DELETE CASCADE,
  content_type VARCHAR(40) NOT NULL,
  data         BYTEA       NOT NULL,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT employee_avatars_type CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  CONSTRAINT employee_avatars_size CHECK (octet_length(data) BETWEEN 1 AND 1048576)
);

-- Meta mensal de faturamento por vendedor. `month` é sempre o dia 1 do mês.
CREATE TABLE employee_goals (
  employee_id  UUID        NOT NULL REFERENCES employees (id) ON DELETE CASCADE,
  month        DATE        NOT NULL,
  target_cents BIGINT      NOT NULL,
  set_by       UUID        REFERENCES users (id),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

  PRIMARY KEY (employee_id, month),
  CONSTRAINT employee_goals_first_day CHECK (EXTRACT(DAY FROM month) = 1),
  CONSTRAINT employee_goals_positive  CHECK (target_cents > 0)
);
