# AutoParts

[![CI](https://github.com/Fortuna09/autoparts-stock/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Fortuna09/autoparts-stock/actions/workflows/ci.yml)
[![Build](https://github.com/Fortuna09/autoparts-stock/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/Fortuna09/autoparts-stock/actions/workflows/build.yml)

Sistema para uma loja de peças e acessórios de carro. Reúne a loja online, a tela de venda do balcão e a
gestão de estoque, funcionários e comissões, todos usando o mesmo estoque.

Está no ar em https://autoparts-stock.vercel.app, e a API pode ser testada em
[/api/docs](https://autoparts-stock.vercel.app/api/docs).

![Página inicial da loja](docs/loja.jpg)

Feito em TypeScript, com Angular 22 no front, Node.js e Express 5 na API e PostgreSQL 17.

## O que o sistema faz

### Loja

Qualquer pessoa navega sem login. A busca aceita nome, código ou modelo do carro ("honda" traz as peças do
Civic), e dá para filtrar por Polo, Gol, Ka, Fox, Jetta, Astra, Civic e Sandero ou ver só as peças
universais. Os filtros ficam na URL, então qualquer resultado pode ser enviado como link.

O login só aparece na hora de comprar. Quando a pessoa volta, o produto que ela escolheu já está no
carrinho. Com a conta, o cliente acompanha os pedidos (inclusive os feitos no balcão) e edita o perfil.

### Balcão

O vendedor entra direto na tela de nova venda. Ele busca a peça, filtra pelo carro do cliente e pode criar a
conta do cliente ali mesmo, com uma senha temporária que aparece uma única vez.

Cada vendedor tem o próprio login e só vê as próprias vendas. Comissão e meta do mês ficam apenas no perfil
dele, porque o cliente costuma enxergar a tela do balcão.

### Gestão

O admin cadastra produtos e funcionários, lança entradas e saídas de estoque, define metas e acompanha
faturamento, comissões e estoque baixo. Só ele cancela vendas, e o cancelamento devolve as peças ao estoque.

## Como rodar

Precisa de Node.js 24 (ou 22.22.3 em diante) e Docker. No lugar do Docker, serve um PostgreSQL 15 ou mais novo.

```bash
# banco
docker compose up -d

# API, em http://localhost:3333/api
cd backend
cp .env.example .env      # troque o JWT_SECRET
npm install
npm run db:migrate
npm run db:seed           # produtos, funcionários e 60 dias de vendas simuladas
npm run dev

# front, em http://localhost:4200 (em outro terminal)
cd frontend
npm install
npm start
```

O seed cria um admin, um cliente e um login para cada vendedor. Os e-mails e senhas estão nas variáveis
`SEED_*` do `backend/.env`. Troque todos antes de usar fora da sua máquina.

## Organização do código

```
backend/
  src/modules/       identity, inventory, employees, sales, reports
  src/shared/        banco, autenticação, erros e o que mais de um módulo usa
  database/          migrations em SQL e fotos do seed
  test/integration/  testes da API com banco
frontend/
  src/app/core/      sessão, chamadas à API e layout da gestão
  src/app/shared/    componentes e funções comuns
  src/app/features/  uma pasta por área: store, counter, sales, inventory...
e2e/                 testes no navegador
```

O backend é um monólito modular. Dentro de cada módulo, `domain` tem as regras, `application` os casos de uso
e `infra` as rotas e o SQL. As regras de negócio não conhecem Express, `pg` nem Zod.

Um módulo não importa código de outro. O de vendas, por exemplo, declara as interfaces de que precisa
(`InventoryGateway`, `SellerGateway`, `CustomerGateway`), e o `compose-app.ts` entrega as implementações. A
exceção é o banco: `reports` só lê, e consulta direto as tabelas dos outros módulos.

No front, a loja, o balcão e a gestão têm cada um o seu layout. Vendedor e admin usam as mesmas URLs, e o
roteador escolhe a tela pelo perfil. Isso é só navegação: quem decide a permissão é sempre a API.

## Como alguns problemas foram resolvidos

### Dois clientes querendo a última peça

A venda trava as linhas dos produtos com `SELECT ... FOR UPDATE` antes de conferir o saldo. O segundo pedido
espera o primeiro terminar, encontra o estoque zerado e é recusado sem gravar nada. As linhas são travadas
sempre na mesma ordem, para que dois pedidos com vários itens não fiquem esperando um pelo outro.

### O mesmo pedido enviado duas vezes

Se a internet cai depois do clique em "Finalizar compra", o cliente não sabe se o pedido foi feito. O
carrinho manda uma chave (`Idempotency-Key`) que se repete nas novas tentativas e muda quando os itens
mudam. Se já existe um pedido com aquela chave, a API devolve o mesmo pedido, sem baixar o estoque de novo.

Por enquanto isso vale para a loja. A venda de balcão ainda não usa a chave.

### Preço e histórico

O preço vem do banco, nunca do navegador. Cada venda guarda o nome e o preço dos produtos e a comissão do
vendedor naquele momento, então mudar o cadastro não altera o que já foi vendido. Os valores são inteiros em
centavos, para não haver erro de arredondamento.

### Saldo de estoque

Ninguém edita o saldo direto. Ele só muda por uma movimentação (entrada, saída, venda ou cancelamento), que
registra quem fez e o saldo resultante.

### Login

A sessão é um JWT em cookie `httpOnly` com `SameSite=Strict`, que o JavaScript da página não consegue ler. As
senhas usam scrypt, e o número de tentativas de login por IP é limitado.

## Testes

```bash
cd backend  && npm test                   # regras e casos de uso, sem banco
cd backend  && npm run test:integration   # API completa com banco
cd frontend && npm test
cd e2e      && npm test                   # fluxos de compra e venda no navegador
```

Os testes de integração usam o [PGlite](https://pglite.dev), um PostgreSQL que roda dentro do Node, e por isso
não precisam de Docker. Ele tem uma conexão só, então não mostra duas transações disputando a mesma linha.
Para testar isso, aponte `TEST_DATABASE_URL` para um PostgreSQL de verdade. Cada arquivo de teste cria e apaga
o próprio banco, sem mexer no que já existe:

```bash
TEST_DATABASE_URL=postgres://autoparts:autoparts@localhost:5432/autoparts npm run test:integration
```

Os testes de navegador sobem a API e o front sozinhos. Na primeira vez, rode `npm install` e
`npx playwright install chromium` dentro de `e2e/`. Para usar um navegador já instalado, defina
`PW_CHANNEL=chrome` ou `PW_CHANNEL=msedge`.

A [CI](.github/workflows/ci.yml) roda todos os testes a cada PR e a cada push na `main`, com a integração nos
dois bancos. O [build](.github/workflows/build.yml) da API e do front roda junto, em um workflow separado.

## API

Com o projeto rodando, a documentação fica em http://localhost:3333/api/docs. Para testar uma rota protegida,
execute antes `POST /auth/login` na própria página.

Ela é gerada dos mesmos schemas Zod que validam as requisições. Os testes de integração comparam cada
resposta com o que está documentado e falham se aparecer um campo ou um erro que não está lá.

## Deploy

O front e a API ficam na Vercel, no mesmo domínio, e o banco no Supabase. Cada push na `main` publica em
produção, e o build aplica as migrations pendentes antes.

Variáveis configuradas na Vercel: `DATABASE_URL` (a do pooler do Supabase), `JWT_SECRET`,
`NODE_ENV=production`, `TRUST_PROXY_HOPS=1`, `DB_POOL_MAX` e `APP_TIMEZONE`. Com `SEED_ON_BUILD=true`, o
build também roda o seed.

Os previews das branches usam o mesmo banco da produção, então o build deles não roda migrations nem seed. Um
preview que dependa de uma migration nova só funciona por completo depois do merge, e uma compra feita nele
baixa o estoque de verdade.

O build descobre em qual ambiente está pela `VERCEL_ENV`, que a própria Vercel preenche. Se ela não vier, o
build para com erro e o site continua na versão anterior, em vez de publicar código novo com o banco
desatualizado. Essa verificação é o script `vercel-build:db`, em [backend/package.json](backend/package.json).

O acesso direto às tabelas pela Data API do Supabase fica fechado; tudo passa pela API do projeto.

## Fotos

As fotos vêm do Wikimedia Commons. Autores e licenças: [peças](backend/database/seed-images/CREDITS.md),
[carros](frontend/public/vehicles/CREDITS.md) e [banner](frontend/public/store/CREDITS.md).
