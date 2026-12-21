# Garagem em Dia — plano de assinatura

**Status:** ideia aprovada, nada implementado. Próximo passo: fechar as [decisões em aberto](#decisões-em-aberto)
e começar pela [etapa 1](#etapas).

## A ideia

Plano mensal de manutenção para o carro do cliente. Ele escolhe o carro, paga um valor fixo por mês
e, a cada 6 mensalidades pagas, um kit com as peças certas para aquele modelo fica separado para
retirada na loja.

| Plano    | Valor por mês (exemplo) | O que inclui                                                    |
| -------- | ----------------------- | --------------------------------------------------------------- |
| Básico   | R$ 49,90                | kit de óleo e filtro a cada 6 meses                             |
| Completo | R$ 89,90                | o básico, mais palhetas, filtro de ar e 10% de desconto na loja |

## Já decidido

- **Pagamento:** Stripe, com a integração completa, em **modo de teste**. Para cobrar de verdade, basta
  ativar a conta e trocar as chaves.
- **Só cartão de crédito** no começo. A documentação do Stripe se contradiz sobre Pix recorrente para
  contas brasileiras.
- **O cartão nunca passa pela API:** o cliente paga na página do Stripe (Checkout) e troca o cartão ou
  cancela no portal do Stripe.
- **Quem ativa a assinatura é o webhook**, não a volta do cliente para a loja: ele pode fechar a aba logo
  depois de pagar.
- **Sem tarefa agendada de cobrança:** o Stripe cobra todo mês sozinho e avisa a API.

## Fluxo

1. O cliente escolhe o carro (usa o "Qual o seu carro?" que já existe) e o plano.
2. A API cria a sessão de pagamento e devolve o endereço do Stripe.
3. A cada mensalidade paga, o Stripe chama o webhook. A API registra o pagamento uma única vez.
4. Na 6ª, 12ª, 18ª... mensalidade paga, a API separa o kit do carro e baixa o estoque.
5. Cartão recusado: a assinatura fica pendente e nenhum kit é liberado até regularizar.
6. O admin vê receita recorrente, assinantes ativos, cancelamentos e os kits a separar.

## Como encaixa no projeto

Módulo novo `subscriptions` (`domain` / `application` / `infra`), montado no `compose-app.ts`. Ele declara as
portas de que precisa (estoque, cliente e pagamento), como `sales` faz em `application/ports/gateways.ts`.
O Stripe fica atrás de uma porta `PaymentGateway`, com um *fake* nos testes.

Tabelas previstas (migration `010`):

| Tabela                    | Para quê                                                                        |
| ------------------------- | ------------------------------------------------------------------------------- |
| `subscription_plans`      | planos, preço em centavos e o ID do preço no Stripe                             |
| `subscription_kit_items`  | quais peças entram no kit de cada plano e modelo de carro                       |
| `subscriptions`           | cliente, carro, plano, situação e IDs do Stripe                                 |
| `subscription_payments`   | mensalidades pagas ou recusadas, com o ID da fatura `UNIQUE`                    |
| `subscription_deliveries` | kits separados, `UNIQUE (assinatura, ciclo)`                                    |
| `payment_events`          | IDs dos eventos já processados, `UNIQUE`: o mesmo aviso pode chegar duas vezes  |

### Cuidados vistos no código atual

- **Assinatura do webhook:** `app.ts` aplica `express.json()` antes dos módulos, e o Stripe exige o corpo
  **bruto** para conferir a assinatura. A rota do webhook precisa de `express.raw()` antes dele.
- **Tipo de movimentação:** `stock_movement_type` só tem `IN`, `OUT`, `SALE` e `SALE_CANCEL`. O kit precisa de um
  tipo próprio, para não se misturar com vendas nos relatórios.
- **Falta de estoque:** `InventoryFacade.withdraw` lança erro quando não há saldo. O webhook não pode
  falhar por isso: o pagamento é registrado e o kit fica "aguardando estoque".
- **Quem fez a movimentação:** `withdraw` pede um `userId`, mas no webhook não há ninguém logado. Usar o
  próprio cliente.
- **Catálogo:** não existe categoria "Manutenção". Incluir óleo, filtros e palhetas no seed.

## Decisões em aberto

- Nomes e valores finais dos planos.
- O primeiro kit sai só na 6ª mensalidade ou já na assinatura?
- O cliente pode trocar de carro ou de plano no meio do ciclo?
- Quem cancela antes de completar o ciclo perde o que pagou, recebe crédito ou recebe o kit proporcional?
- O vendedor ganha comissão por assinatura feita no balcão?

## Etapas

1. Categoria "Manutenção" no seed e tabelas dos planos e kits.
2. Domínio e casos de uso com pagamento *fake*: assinar, registrar mensalidade, separar kit, cancelar.
3. Webhook e Checkout do Stripe em modo de teste.
4. Telas do cliente: página do plano e "Minha assinatura".
5. Telas do admin: planos, assinantes, kits a separar e receita recorrente no dashboard.
6. Demonstração: avançar o tempo no Stripe (*test clocks*) para mostrar 6 meses e uma cobrança recusada.

## Preparação

- Criar a conta no Stripe e copiar as chaves do **modo de teste**.
- Pôr as chaves no `backend/.env` e nas variáveis da Vercel: `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET`.
  **Nunca** commitar as chaves; o `.env` já está fora do git.

## Referências

- [Simular o tempo no Stripe](https://docs.stripe.com/billing/testing/test-clocks) ·
  [Testar assinaturas](https://docs.stripe.com/billing/testing)
- [Pagamentos aceitos no Brasil](https://support.stripe.com/questions/accepted-payment-methods-in-brazil) ·
  [Pix recorrente](https://docs.stripe.com/changelog/dahlia/2026-04-22/pix-recurring-payments-support)
