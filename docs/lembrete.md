# Lembrete — continuar o Garagem em Dia

O plano completo está em [garagem-em-dia.md](garagem-em-dia.md). Aqui é só o que fazer, em ordem.

## 1. Preparar o computador

- [ ] Ter o Node 24 (ou 22.22.3 em diante) e o Docker instalados
- [ ] Clonar o projeto, se ainda não estiver aí:

  ```bash
  git clone https://github.com/Fortuna09/autoparts-stock.git
  ```

- [ ] Entrar na pasta do projeto e ir para o branch:

  ```bash
  git fetch && git switch feat/garagem-em-dia
  ```

- [ ] Criar o `backend/.env` a partir do `backend/.env.example` (ele não vai para o GitHub)
- [ ] Subir o projeto seguindo o "Como rodar" do [README](../README.md) e ver a loja em http://localhost:4200

## 2. Começar a feature

- [ ] Abrir uma sessão nova na pasta do projeto e colar:

  > Leia docs/garagem-em-dia.md. Vamos começar essa feature: primeiro feche comigo as decisões em
  > aberto e depois faça a etapa 1. Commits pequenos, uma frase em português, sem coautoria.

- [ ] Pensar antes nestas respostas:
  - Nomes e valores finais dos planos
  - O primeiro kit sai na 6ª mensalidade ou já na assinatura?
  - Pode trocar de carro ou de plano no meio do ciclo?
  - O que acontece com quem cancela antes de completar o ciclo?
  - O vendedor ganha comissão por assinatura feita no balcão?

## 3. Só na etapa 3 (pagamento)

- [ ] Criar a conta no Stripe e ficar no **modo de teste**
- [ ] Pôr `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` no `backend/.env` e na Vercel
- [ ] Nunca commitar as chaves nem colar em conversa

Quando a feature estiver pronta, este arquivo pode ser apagado.
