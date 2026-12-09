-- Vendedor = funcionário: cada vendedor tem o PRÓPRIO login (usuário SELLER) ligado ao cadastro
-- de funcionário (que guarda a comissão). Ao vender, o sistema sabe quem vendeu pelo login —
-- sem conta compartilhada de "balcão" escolhendo o vendedor numa lista.
-- FK entre módulos (employees -> users), aceitável no monólito como as demais.
ALTER TABLE employees
  ADD COLUMN user_id UUID REFERENCES users (id),
  ADD CONSTRAINT employees_user_unique UNIQUE (user_id);
