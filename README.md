# AutoParts Stock

[![CI](https://github.com/Fortuna09/autoparts-stock/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Fortuna09/autoparts-stock/actions/workflows/ci.yml)

Sistema de gestão de **estoque e vendas** para uma loja de peças automotivas de customização,
com controle de acesso por perfil, relatórios gerenciais e **comissão por funcionário**.

| Camada   | Tecnologia                                                                 |
| -------- | -------------------------------------------------------------------------- |
| Backend  | Node.js 22+ · TypeScript · Express 5 · Zod · JWT (jose) · `pg`             |
| Banco    | PostgreSQL 17 (Docker) · migrations em SQL puro                            |
| Frontend | Angular 22 · **Signal Forms** · signals · `httpResource` · standalone/zoneless |
| Testes   | Vitest (backend e frontend) · Playwright (navegador) · GitHub Actions      |

```
autoparts-stock/
├── docker-compose.yml   # PostgreSQL
├── backend/             # API REST (Clean Architecture, monólito modular)
├── frontend/            # SPA Angular
└── e2e/                 # testes de navegador (Playwright)
```

---

## Como rodar

**Pré-requisitos:** Node.js 22.12+ e Docker (ou um PostgreSQL 15+ local).

```bash
# 1) Banco de dados
docker compose up -d

# 2) Backend  (http://localhost:3333/api)
cd backend
cp .env.example .env          # ajuste JWT_SECRET!
npm install
npm run db:migrate            # cria as tabelas
npm run db:seed               # usuários, funcionários, produtos e ~60 dias de vendas simuladas
npm run dev

# 3) Frontend (http://localhost:4200) — em outro terminal
cd frontend
npm install
npm start
```

O `ng serve` usa um **proxy** (`frontend/proxy.conf.json`) que encaminha `/api` para `localhost:3333`,
então front e API ficam na mesma origem e o cookie de sessão funciona sem configuração extra.

**Usuários de demonstração:** criados pelo seed a partir das variáveis `SEED_ADMIN_*`,
`SEED_SELLER_*` e `SEED_CUSTOMER_*` do `backend/.env` (veja os valores padrão em `backend/.env.example`).
O cliente de demonstração já tem alguns pedidos online em "Meus pedidos". Cada funcionário do seed
tem o próprio login de vendedor: `SEED_SELLER_EMAIL` é o do Carlos Mendes; os demais entram com o
próprio e-mail (ex.: `ana.souza@autoparts.local`) e a senha `SEED_SELLER_PASSWORD`.
Troque-os em qualquer ambiente que não seja a sua máquina.

### Scripts úteis

| Onde     | Comando              | O que faz                                   |
| -------- | -------------------- | ------------------------------------------- |
| backend  | `npm run dev`        | API com reload automático (tsx watch)       |
| backend  | `npm test`           | testes unitários (domínio + casos de uso)   |
| backend  | `npm run test:integration` | testes de integração (API + PostgreSQL em memória) |
| backend  | `npm run test:all`   | unitários + integração                      |
| backend  | `npm run build`      | compila para `dist/` (`npm start` executa)  |
| backend  | `npm run typecheck`  | checagem de tipos sem gerar arquivos        |
| frontend | `npm start`          | dev server com proxy para a API             |
| frontend | `npm test`           | testes (Vitest)                             |
| frontend | `npm run build`      | build de produção em `dist/`                |
| e2e      | `npm test`           | fluxos de venda no navegador (sobe API e front sozinho) |

---

## Perfis e permissões

São três perfis, cada um com a sua área no front: a **gestão** (menu lateral) para o admin, o
**balcão** (topo enxuto) para o vendedor e a **loja online** (`/store`) para o cliente.

| Funcionalidade                                     | Cliente (`CUSTOMER`) | Vendedor (`SELLER`) | Admin (`ADMIN`) |
| -------------------------------------------------- | :------------------: | :-----------------: | :-------------: |
| Loja online: navegar no catálogo                   | ✅ (também sem login) | ❌                 | ❌              |
| Loja online: carrinho e checkout                   | ✅                   | ❌                  | ❌              |
| Meus pedidos (online + balcão vinculados à conta)  | ✅                   | ❌                  | ❌              |
| Trocar a própria senha                             | ✅                   | ✅                  | ✅              |
| Consultar produtos e estoque                       | ❌                   | ✅ (sem custo)       | ✅ (com custo)   |
| Registrar venda de balcão                          | ❌                   | ✅ (sempre em seu nome) | ✅ (escolhe o vendedor) |
| Cadastrar cliente na hora da venda (senha temporária) | ❌                | ✅                  | ✅              |
| Ver vendas                                         | ❌                   | só as próprias      | todas           |
| Cancelar venda (estorna estoque)                   | ❌                   | ❌                  | ✅              |
| Cadastrar/editar produtos, entradas e saídas       | ❌                   | ❌                  | ✅              |
| Cadastrar funcionários/vendedores (com login) e comissão | ❌             | ❌                  | ✅              |
| Dashboard, relatório de vendas, estoque, comissões | ❌                   | ❌                  | ✅              |
| Cadastrar administradores e gerenciar usuários     | ❌                   | ❌                  | ✅              |
| Meu perfil: telefone, foto, meta do mês e histórico | ❌                  | ✅                  | ❌              |
| Meu perfil na loja: nome, telefone, foto, compras  | ✅                   | ❌                  | ❌              |
| Enviar foto dos produtos                           | ❌                   | ❌                  | ✅              |
| Definir metas mensais de faturamento por vendedor  | ❌                   | ❌                  | ✅              |

- **Isolamento do vendedor:** ele vê SOMENTE as vendas em que é o vendedor (o filtro de vendedor
  enviado por ele é ignorado) e não acessa a lista nem os dados dos colegas; o admin vê tudo.
- **Peças por carro:** cada peça pode servir em um ou mais modelos (Polo, Gol, Ka, Fox, Jetta,
  Astra, Civic, Sandero — tabela `vehicle_models`, criada pela migration 009); a que não serve em
  nenhum específico é **genérica** (universal). Na loja, "Qual o seu carro?" filtra os produtos
  (`/store/products?carro=gol` ou `?carro=generic`) e a página inicial oferece voltar às peças do
  último carro escolhido; cada card diz "Serve em Gol · Fox" ou "Universal". A busca por texto
  também encontra pelo carro ("honda" traz as peças do Civic). O admin marca a compatibilidade no cadastro do produto e o
  vendedor filtra pelo carro do cliente na busca do balcão.
- **Loja online:** é pública e é a página inicial de quem não está logado. `/store` tem o banner,
  as peças em destaque (SKUs em `home-page/highlights.ts`) e a chamada para buscar pelo carro;
  `/store/products` tem todos os produtos. Os filtros ficam na URL (`?busca=`, `?categoria=`,
  `?carro=`), então o campo de busca do cabeçalho funciona em qualquer página e todo resultado vira
  link. O visitante navega à vontade; ao tentar comprar, um popup leva ao login ou ao cadastro e, na
  volta, o produto já está no carrinho (`?comprar=<id>`). O cabeçalho tem a busca, o **carrinho** e a
  **conta**, que reúne Meu perfil, Meus pedidos e Sair (ou Entrar/Criar conta, para o visitante) e o
  seletor de aparência claro/escuro. Em *Meu perfil* o cliente edita nome, telefone e foto, vê o
  resumo das compras, os pedidos recentes e troca a senha.
- **Visual:** a loja é grafite, vinho e âmbar sobre fundo claro, com DM Sans nos textos e Instrument
  Serif só na marca. Abre no modo claro; o escuro é opcional e a escolha fica lembrada. Nome, logotipo
  e redes sociais ficam num arquivo só: `frontend/src/app/core/brand.ts`. O banner é
  `frontend/public/store/hero.jpg` (com `CREDITS.md`). A gestão e o balcão são propositalmente neutros
  e sem enfeites. O CSS global fica em `frontend/src/styles/` (`tokens.css`, `base.css`,
  `components.css`, `store-theme.css`): todos usam os mesmos tokens e a loja só troca os valores
  dentro de `.store-theme`.
- **Imagens** (foto de vendedor, de cliente e de produto) seguem uma regra única: PNG/JPEG/WEBP,
  assinatura binária conferida (SVG recusado), guardadas no banco e servidas com `?v=<versão>`.
  Os produtos do seed já vêm com **fotos reais de peças** (`backend/database/seed-images/`, do
  Wikimedia Commons com licença livre; autores e licenças em `CREDITS.md`). As peças de um modelo
  mostram o próprio carro na área da peça (não há foto livre da peça avulsa de fabricante); as
  fotos do "Qual o seu carro?" ficam em `frontend/public/vehicles/` (com `CREDITS.md`). Rodar o
  seed num banco existente acrescenta os produtos do seed que faltam e as fotos que faltam.
- **Balcão do vendedor:** a página inicial é a *Nova venda*. O topo tem só *Nova venda* e
  *Produtos* — uma busca simples (nome, SKU ou marca, com categorias como atalho) onde cada peça é
  adicionada direto na venda em andamento, com a quantidade ajustada ali mesmo. O resto (Meu perfil,
  Minhas vendas, Sair) fica no ícone com a foto do vendedor. As telas de venda não mostram comissão
  nem dados do vendedor, porque o cliente costuma ver o balcão: isso fica só em *Meu perfil*.
- **Meu perfil (vendedor):** aberto pelo ícone do balcão. Ele mantém o próprio telefone/WhatsApp
  e a foto (PNG/JPEG/WEBP até 1 MB, guardada no banco e validada pela assinatura do arquivo) e
  acompanha a meta do mês (progresso, quanto falta, média diária necessária, projeção), o histórico
  dos últimos 6 meses e as últimas vendas. As metas mensais são definidas pelo admin na edição do
  funcionário.
- **Vendedor = funcionário:** o login de vendedor nasce no cadastro de *Funcionários* (e-mail +
  senha inicial) e fica ligado a ele (`employees.user_id`). Ao vender, a API sabe quem vendeu pelo
  login — não há conta compartilhada de balcão nem lista para escolher o vendedor. Desativar o
  funcionário bloqueia o login; funcionários antigos sem acesso ganham login por "Liberar login".
  A gestão de *Usuários* cria apenas administradores.
- O cadastro público (`/register`) **sempre** cria conta de `CUSTOMER` — o perfil nunca vem do
  cliente. Pode ser desligado com `ALLOW_PUBLIC_SIGNUP=false`.
- **Cliente cadastrado no balcão:** o vendedor informa nome e e-mail na tela de venda; a API gera
  uma senha temporária, mostrada uma única vez, e marca a conta com `mustChangePassword`. O cliente
  entra na loja com ela e é convidado a trocá-la em *Minha conta*.
- **Compra online = venda real:** o checkout gera uma venda com canal `ONLINE`, com a mesma baixa de
  estoque transacional do balcão, mas sem vendedor e sem comissão (garantido também por `CHECK` no banco).
  O preço é sempre o do cadastro, nunca o do carrinho do navegador.

**Funcionários × usuários:** *usuário* é quem acessa o sistema; *funcionário* é o vendedor que recebe
comissão. Toda venda registra os dois: quem lançou (`created_by`) e quem vendeu (`employee_id`).

---

## Arquitetura do backend

Monólito modular com **Clean Architecture** — cada módulo é um candidato natural a microserviço.

```
src/
├── main.ts                  # entrada: lê o .env, abre o PostgreSQL e sobe o servidor
├── compose-app.ts           # composition root: único lugar que conhece as implementações
├── app.ts                   # Express: helmet, CORS, JSON, cookies, rotas, error handler
├── config/env.ts            # variáveis de ambiente validadas com zod (fail fast)
├── shared/                  # "shared kernel"
│   ├── domain/              # erros de domínio, perfis de usuário
│   ├── application/         # portas (UnitOfWork, TokenService), paginação
│   └── infra/               # Database (pg + AsyncLocalStorage), migrator, JWT, guards HTTP
├── modules/
│   ├── identity/            # usuários, cadastro, login, perfis
│   ├── inventory/           # produtos e movimentações de estoque
│   ├── employees/           # vendedores e taxa de comissão
│   ├── sales/               # vendas, itens, cancelamento
│   └── reports/             # leitura agregada (CQRS "lite")
└── scripts/                 # migrate e seed (CLI)
database/migrations/         # SQL versionado, um arquivo por módulo
test/integration/            # testes da API completa contra PostgreSQL em memória (PGlite)
```

Dentro de cada módulo:

```
modules/sales/
├── domain/          # Entidades e regras puras (Sale, cálculo de comissão) + interface do repositório
├── application/     # Casos de uso, DTOs e PORTAS que o módulo precisa de outros módulos
├── infra/           # Implementações: repositório PostgreSQL, rotas Express, schemas zod
└── sales-module.ts  # Fábrica: monta tudo e expõe o router
```

**Regra de dependência:** `infra → application → domain`. O domínio não importa Express, `pg` nem zod.

**Comunicação entre módulos:** vendas não acessa tabelas nem repositórios de estoque/funcionários.
Ela declara as portas `InventoryGateway` e `SellerGateway`, e o `main.ts` injeta as APIs públicas
`InventoryFacade` e `SellerDirectory`. Para extrair um microserviço, basta trocar essas
implementações por clients HTTP/gRPC (e a transação local por uma saga).

### Decisões importantes

- **Concorrência no estoque:** a venda roda numa transação que faz `SELECT ... FOR UPDATE ORDER BY id`
  nos produtos. Dois pedidos simultâneos pela última unidade nunca vendem duas vezes, e a ordenação
  evita *deadlock*. A constraint `CHECK (stock_quantity >= 0)` é a última linha de defesa.
- **Tudo ou nada:** se um item não tem estoque, nenhuma baixa e nenhuma venda são gravadas.
  A API devolve **todos** os problemas de uma vez (`details.problems`).
- **Transação sem "prop drilling":** o `PgDatabase` usa `AsyncLocalStorage`; repositórios chamados dentro
  de `uow.run()` usam automaticamente a mesma conexão/transação.
- **`Database` é uma interface:** repositórios, migrator e seed dependem dela, não do pool do `pg`.
  Produção usa `PgDatabase`; os testes de integração usam `PgliteDatabase` sem mudar nenhum módulo.
- **Dinheiro em centavos (`INTEGER`/`BIGINT`)**: sem erros de ponto flutuante. Conversão só na borda (front).
- **Preço vem do banco**, nunca do cliente. Itens guardam **snapshot** de nome, SKU e preço; a venda
  guarda a **taxa de comissão vigente** — mudar o cadastro não altera o histórico.
- **Estoque é um livro-razão:** o saldo só muda por movimentações (`IN`, `OUT`, `SALE`, `SALE_CANCEL`),
  cada uma com o saldo resultante. O `PUT` de produto não aceita estoque.
- **Relatórios (CQRS lite):** consultas SQL agregadas, sem entidades. Datas respeitam `APP_TIMEZONE`.

### Segurança

- Senhas com **scrypt** (nativo do Node) + sal aleatório; comparação em tempo constante.
- JWT (HS256, algoritmo fixo) em **cookie `httpOnly` + `SameSite=Strict`** — o JavaScript do front
  nunca vê o token (protege de XSS) e o navegador não o envia a partir de outros sites (CSRF).
- Login com mensagem genérica e tempo de resposta uniforme (dificulta descobrir e-mails cadastrados).
- *Rate limit* no login/cadastro, `helmet`, CORS restrito, corpo JSON limitado a 100 kB.
- Validação de entrada com **zod** em toda rota; erros internos nunca vazam stack trace.
- Autorização sempre no backend — os guards do Angular são apenas UX.

---

## Testes

| Tipo                  | Onde / comando                         | O que cobre                                              |
| --------------------- | -------------------------------------- | -------------------------------------------------------- |
| Unitários             | backend · `npm test`                   | entidades e casos de uso com *fakes* em memória (sem banco, < 1 s) |
| Integração            | backend · `npm run test:integration`   | API HTTP completa + PostgreSQL real em memória, ponta a ponta |
| Frontend              | frontend · `npm test`                  | formulários (Signal Forms) e utilitários                 |
| Navegador             | e2e · `npm test`                       | compra na loja e venda no balcão, do clique ao banco     |

**Como funcionam os testes de integração** (`backend/test/integration/`):

1. `startTestApp()` cria um banco novo com o [PGlite](https://pglite.dev), que é o PostgreSQL compilado
   para WebAssembly e roda dentro do processo do Node. **Não precisa de Docker.**
2. Aplica as migrations de verdade e roda o seed (os mesmos casos de uso de produção).
3. Monta a API com o **mesmo `composeApp` do `main.ts`**, sobe numa porta livre e conversa por HTTP
   com `fetch`, guardando o cookie de sessão como um navegador.

Cada arquivo tem o próprio banco, então as suítes rodam em paralelo sem interferir umas nas outras.
Elas cobrem migrations e constraints, login/cadastro/rate limit, produtos e livro-razão de estoque,
vendas (tudo ou nada, comissão, cancelamento, permissões) e os relatórios conferidos contra o banco.

**PostgreSQL de verdade:** o PGlite tem uma única conexão, então nele as transações rodam em fila e a
disputa de *locks* do `SELECT ... FOR UPDATE` não acontece. Com `TEST_DATABASE_URL` apontando para um
servidor, os mesmos testes usam o `PgDatabase` de produção, e entra também o teste em que uma venda
espera outra transação. Cada arquivo cria e apaga o próprio banco (`autoparts_test_*`), sem tocar no
banco da URL:

```bash
TEST_DATABASE_URL=postgres://autoparts:autoparts@localhost:5432/autoparts npm run test:integration
```

**Testes de navegador** (`e2e/`): na primeira vez, `npm install` e `npx playwright install chromium`. Para
usar o navegador já instalado, sem baixar outro, defina `PW_CHANNEL=msedge` ou `PW_CHANNEL=chrome`. Eles
usam as portas 3334 e 4201 e um banco descartável, então podem rodar junto com o ambiente de desenvolvimento.

### CI (GitHub Actions)

Todo PR e todo push na `main` rodam em paralelo ([ci.yml](.github/workflows/ci.yml)): tipos, unitários e build
do backend; integração no PGlite **e** no PostgreSQL 17; testes e build do front; e os fluxos no navegador.
Se um fluxo falhar, o relatório do Playwright fica anexado à execução.

---

## Arquitetura do frontend

```
src/app/
├── core/
│   ├── api/                 # modelos, erros, query params
│   ├── auth/                # service com signals, guards, interceptor
│   └── layout/shell/        # shell.ts · shell.html · shell.css
├── shared/
│   ├── components/          # field-errors/ · pagination/ · period-filter/
│   ├── pipes/               # cents.pipe.ts
│   └── utils/               # money, period, validation
└── features/                # uma pasta por domínio, carregada sob demanda (lazy loading)
    ├── sales/
    │   ├── sale-list-page/      # sale-list-page.ts · .html
    │   ├── sale-form-page/      # sale-form-page.ts · .html · .css
    │   ├── sale-detail-page/
    │   ├── sale.models.ts       # contratos da API do domínio
    │   ├── sales.service.ts
    │   └── sales.routes.ts
    ├── counter/                 # balcão do vendedor (layout próprio)
    │   ├── seller-shell/  seller-menu/   # topo enxuto + ícone com perfil, vendas e sair
    │   ├── counter-sale-page/  product-search-page/
    │   ├── sale-draft.service.ts         # venda em andamento em signals (sessionStorage por usuário)
    │   └── counter.routes.ts
    ├── customers/
    │   └── customer-picker/     # busca/cadastro de cliente na tela de venda
    └── store/                   # loja online do cliente (layout próprio)
        ├── store-shell/         # cabeçalho com carrinho e aviso de senha temporária
        ├── catalog-page/  product-card/  cart-page/
        ├── orders-page/  order-detail-page/  account-page/
        ├── cart.service.ts      # carrinho em signals, salvo por usuário no localStorage
        └── store.routes.ts
```

- **Três áreas, três layouts:** `Shell` (gestão, `adminGuard`), `SellerShell` (balcão) e
  `StoreShell` (loja, `storefrontGuard`: visitante ou cliente). Admin e vendedor usam as mesmas URLs (`/sales/new`,
  `/products`...): o `canMatch` `sellerMatch` dá ao vendedor o layout e as telas do balcão e, para
  os demais, a rota "não existe" e o router segue para a da gestão. A rota `/` manda cada perfil
  para a sua página inicial (`AuthService.homeUrl()`).

- **Um componente = uma pasta** com `.ts`, `.html`, `.css` (quando há estilos) e `.spec.ts` lado a
  lado — nada de `template`/`styles` inline. Models, service e rotas ficam na raiz da feature.
- **Aliases** `@core/*`, `@shared/*` e `@features/*` (em `tsconfig.json`) para imports entre áreas;
  imports dentro da mesma feature continuam relativos (`../sales.service`).

- **Interfaces** tipam todos os contratos da API (`*.models.ts`), espelhando os DTOs do backend.
- **Signal Forms** (`@angular/forms/signals`) em todos os formulários:
  - `form(model, schema, { submission })` + `[formRoot]` no `<form>` e `[formField]` nos inputs;
  - validadores declarativos (`required`, `email`, `min`, `pattern`...), `validate` para regras entre
    campos (confirmação de senha), `applyEach` para listas (itens da venda), `hidden`/`readonly`
    condicionais e `debounce` nos filtros de busca;
  - erros da API voltam como erros do formulário (`toServerError`).
- **`httpResource`** para leituras reativas (refaz a requisição quando um signal de filtro muda) e
  **`linkedSignal`** para voltar à página 1 quando os filtros mudam ou para carregar o modelo de edição.

---

## Deploy (Vercel + Supabase)

| Peça           | Onde     | Configuração                                                           |
| -------------- | -------- | ---------------------------------------------------------------------- |
| Banco          | Supabase | PostgreSQL gerenciado (o Docker fica só para desenvolvimento local)    |
| Front + API    | Vercel   | `vercel.json`: build do Angular + API Express como função em `/api/*` |

- **Um domínio só:** o front e a API (`api/index.mjs` → `backend/src/serverless.ts`) ficam no
  mesmo domínio, então o cookie `SameSite=Strict` funciona sem nenhuma configuração extra.
- **Deploy automático:** todo push na `main` publica em produção. O build roda as migrations
  pendentes (`npm run vercel-build` no backend); com `SEED_ON_BUILD=true` roda também o seed.
- **Variáveis na Vercel:** `DATABASE_URL` (pooler do Supabase, usuário `autoparts_app`),
  `JWT_SECRET`, `NODE_ENV=production`, `TRUST_PROXY_HOPS=1`, `DB_POOL_MAX`, `APP_TIMEZONE`.
- **Data API do Supabase fechada:** tabelas do `public` com RLS ligado e sem privilégios para
  `anon`/`authenticated` (também para as tabelas futuras); a única porta de entrada é a API.

---

## Endpoints

**Swagger:** a referência completa, com os campos de cada rota e o botão para testar, fica em
[`/api/docs`](http://localhost:3333/api/docs), e o documento OpenAPI 3.1, em `/api/openapi.json` (dá para importar
no Postman). Para testar rotas protegidas, execute `POST /auth/login` ali mesmo: o cookie de sessão vale para as
próximas chamadas. `API_DOCS=false` desliga os dois.

A documentação não é escrita à parte:

- A **entrada** vem dos mesmos schemas zod que validam a requisição; as **respostas** têm um schema conferido pelo
  TypeScript contra o DTO. Fica ao lado das rotas de cada módulo (`*-docs.ts`), e `HttpModule` exige `docs`.
- Um teste unitário compara as rotas registradas no Express com as documentadas.
- Nos testes de integração, **toda resposta** da API é comparada com o Swagger (campo a mais, a menos ou erro não
  previsto falha), e o acesso escrito em cada rota é conferido com os três perfis.

Resumo das rotas:

| Método | Rota                                   | Acesso   |
| ------ | -------------------------------------- | -------- |
| POST   | `/api/auth/register` · `/login` · `/logout` | público (register cria `CUSTOMER`) |
| GET    | `/api/auth/me`                         | logado   |
| PATCH  | `/api/auth/me/password`                | logado   |
| GET    | `/api/store/products` · `/categories` · `/:id` | público (catálogo sem custo/saldo; `?vehicle=gol` ou `generic`) |
| GET    | `/api/store/vehicles`                  | público (modelos de carro com contagem de peças) |
| GET/POST | `/api/store/orders` · `/api/store/orders/:id` | cliente (só os próprios pedidos) |
| GET/POST | `/api/customers`                     | admin, vendedor (POST devolve a senha temporária) |
| GET    | `/api/products` · `/categories` · `/:id` | admin, vendedor |
| POST/PUT | `/api/products` · `/api/products/:id` | admin   |
| GET/POST | `/api/products/:id/stock-movements`  | admin    |
| GET    | `/api/employees` · `/:id`              | admin (vendedor não vê os colegas) |
| GET    | `/api/employees/me`                    | vendedor (o próprio cadastro) |
| POST/PUT | `/api/employees` · `/:id` (POST aceita `password` = cria o login) | admin |
| POST   | `/api/employees/:id/login`             | admin (libera login de funcionário antigo) |
| PATCH  | `/api/employees/me`                    | vendedor (telefone/WhatsApp) |
| PUT/DELETE | `/api/employees/me/avatar` (corpo binário `image/png\|jpeg\|webp`) | vendedor |
| GET    | `/api/employees/:id/avatar`            | admin, vendedor |
| GET    | `/api/employees/:id/goals` · PUT `/:id/goals/:AAAA-MM` (`targetCents`, `null` remove) | admin |
| GET    | `/api/reports/me/performance`          | vendedor (meta do mês + 6 meses) |
| PUT/DELETE | `/api/products/:id/image` (binário, até 2 MB) · GET `/api/products/:id/image` | admin · equipe |
| GET    | `/api/store/products/:id/image`        | público (só produto ativo) |
| GET/PATCH | `/api/store/profile` · PUT/DELETE/GET `/api/store/profile/avatar` | cliente (o próprio) |
| GET    | `/api/store/orders/summary`            | cliente (pedidos, total gasto, último pedido) |
| GET/POST | `/api/sales` · `/api/sales/:id`      | admin, vendedor (vendedor vende e vê só em seu nome) |
| POST   | `/api/sales/:id/cancel`                | admin    |
| GET    | `/api/reports/sales` · `/commissions` · `/stock` (`?from=YYYY-MM-DD&to=...`) | admin |
| GET/POST/PATCH | `/api/users` · `/api/users/:id`  | admin    |

Erros seguem sempre o formato `{ "error": { "code", "message", "details?" } }`.

---

## Próximos passos sugeridos

- Refresh token / revogação de sessão e auditoria de ações administrativas.
- Categorias e fornecedores como entidades; pedidos de compra gerando entradas de estoque.
- Eventos de domínio (`SaleCompleted`, `StockLow`) — primeiro passo para microserviços e notificações.
