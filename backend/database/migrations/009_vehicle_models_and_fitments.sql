-- Modelos de carro e compatibilidade das peças ("serve no Gol", "serve no Civic").
-- Produto SEM nenhuma compatibilidade é GENÉRICO (universal): serve em qualquer carro.
-- Os modelos são dados de referência do catálogo, por isso nascem aqui (valem em todo ambiente).
CREATE TABLE vehicle_models (
  slug       VARCHAR(40) PRIMARY KEY,
  make       VARCHAR(40) NOT NULL,
  name       VARCHAR(60) NOT NULL,
  -- Gerações/anos cobertos, só para exibição (ex.: "G5 / G6 / G7").
  generation VARCHAR(60),
  sort_order SMALLINT    NOT NULL DEFAULT 0,

  -- "generic" é reservado para o filtro de peças universais.
  CONSTRAINT vehicle_models_slug CHECK (slug ~ '^[a-z0-9-]{2,40}$' AND slug <> 'generic')
);

CREATE TABLE product_fitments (
  product_id   UUID        NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  vehicle_slug VARCHAR(40) NOT NULL REFERENCES vehicle_models (slug) ON DELETE CASCADE,
  PRIMARY KEY (product_id, vehicle_slug)
);

-- Filtro "peças para o Gol": busca pelo modelo.
CREATE INDEX product_fitments_vehicle ON product_fitments (vehicle_slug);

INSERT INTO vehicle_models (slug, make, name, generation, sort_order) VALUES
  ('polo',    'Volkswagen', 'Polo',    '2018 em diante',     1),
  ('gol',     'Volkswagen', 'Gol',     'G5 / G6 / G7',       2),
  ('ka',      'Ford',       'Ka',      '2015 em diante',     3),
  ('fox',     'Volkswagen', 'Fox',     '2010 em diante',     4),
  ('jetta',   'Volkswagen', 'Jetta',   '2011 em diante',     5),
  ('astra',   'Chevrolet',  'Astra',   'Hatch 2003 a 2011',  6),
  ('civic',   'Honda',      'Civic',   'G10 (2017 a 2021)',  7),
  ('sandero', 'Renault',    'Sandero', '2015 em diante',     8);
