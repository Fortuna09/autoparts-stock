-- Pedido repetido (clique duplo, internet que caiu, nova tentativa) não vira segunda compra:
-- o navegador manda a mesma chave (cabeçalho Idempotency-Key) e a API devolve o pedido já gravado.
ALTER TABLE sales ADD COLUMN idempotency_key UUID;

-- A chave vale por usuário. Vendas sem chave (balcão, seed e as antigas) ficam fora do índice.
CREATE UNIQUE INDEX sales_idempotency_key_idx ON sales (created_by, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
