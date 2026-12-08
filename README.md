<div align="center">

# MMT Urbana CRM

**O CRM comercial da MMT Urbana, revenda de produtos Apple em Londrina (PR).**
Do primeiro contato com o lead até o pedido fechado, sem planilha no meio do caminho.

![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![MUI](https://img.shields.io/badge/MUI-9-007FFF?logo=mui&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white)

</div>

---

## Sumário

- [A história](#a-história)
- [O que o sistema faz](#o-que-o-sistema-faz)
- [Stack](#stack)
- [Arquitetura](#arquitetura)
- [Como rodar](#como-rodar)
- [Comandos úteis](#comandos-úteis)
- [Como o projeto é conduzido](#como-o-projeto-é-conduzido)
- [Autor](#autor)

---

## A história

### De onde veio

A **MMT Urbana Serviços Digitais LTDA** revende produtos Apple. Como quase todo varejo de
tecnologia hoje, a venda começa longe da loja: o cliente chama no WhatsApp, pergunta pelo
Instagram, compara preço em minutos e decide pelo acompanhamento que recebe. Quem foi
contatado, quando, com qual proposta e em que ponto a conversa parou é o que separa a venda
fechada da venda perdida.

Toda essa operação comercial vivia em **planilhas** mantidas à mão e compartilhadas pela
equipe. Funcionou enquanto a base era pequena. Quando a base cresceu, começaram os problemas:

- leads cadastrados sem nenhum registro de contato, e ninguém sabia quem faltava chamar;
- nenhum histórico de negociação por cliente;
- faturamento e ticket médio por cliente só saíam com conta feita à mão;
- nenhum controle sobre quem da equipe via o quê;
- nome, telefone e CPF de clientes em uma planilha copiada de mão em mão, sem atender à
  **LGPD** (Lei nº 13.709/2018).

### Por que existe

O MMT Urbana CRM nasceu para **substituir essa planilha**. Ele centraliza clientes, leads,
equipe e o ciclo comercial inteiro (negociação, orçamento, pedido e troca de aparelho usado),
com acesso controlado por perfil e tratamento explícito dos dados pessoais.

Duas decisões vêm direto dessa origem:

- **Importar a planilha antiga é parte central do sistema, não um extra.** Sem um caminho
  confiável de migração, com pré-análise (`dryRun`), deduplicação e relatório das linhas com
  problema, ninguém trocaria a planilha pelo sistema.
- **Nenhum número na tela é inventado.** Toda métrica (faturamento, ticket médio, conversão de
  lead em cliente, valor em negociação aberta) é calculada pelo servidor a partir dos dados
  reais. O vendedor não precisa abrir a planilha para conferir nada.

O projeto também é o **trabalho de estágio** do curso de Bacharelado em Engenharia de Software
do Centro Universitário Filadélfia (UniFil), em Londrina, construído sobre a operação comercial
real da empresa.

---

## O que o sistema faz

| Módulo | O que entrega |
|---|---|
| **Dashboard** | Indicadores reais da operação: clientes, leads, conversão, faturamento, ticket médio |
| **Clientes & Leads** | Cadastro, qualificação, origem do lead, registro de contato, busca, filtros, exportação XLSX e importação CSV da planilha legada |
| **Negociações** | Quadro estilo kanban com arrastar e soltar, itens com desconto e conversão em pedido |
| **Orçamentos** | Emissão a partir da negociação, com parcelamento por taxa configurável e aparelho usado como parte do pagamento |
| **Pedidos** | Acompanhamento do pedido nascido da negociação, com forma de pagamento e situação |
| **Produtos** | Catálogo por categoria (iPhone, iPad, Mac, Apple Watch, Áudio, Acessórios) e movimentação de estoque |
| **Dispositivos Usados** | Avaliação técnica do aparelho que o cliente entrega na troca |
| **Usuários** | Gestão da equipe, perfis, ativação e reset de senha, exportação CSV |
| **Configurações** | Dados da loja, validade padrão do orçamento e taxas de 1 a 12 parcelas |
| **LGPD** | Exclusão lógica em todo o sistema e eliminação ou anonimização de dados pessoais, com registro de auditoria |

### O ciclo comercial

```mermaid
flowchart LR
    L[Lead] -->|qualifica e registra contato| C[Cliente]
    C --> N[Negociação<br/>ABERTA]
    N --> O[Orçamento]
    U[Aparelho usado<br/>avaliado pelo técnico] -.->|entra no pagamento| O
    N -->|GANHA| P[Pedido]
    N -->|PERDIDA| X[Encerrada]
    P --> E[Saída de estoque]
```

### Perfis de acesso

| Perfil | Quem é | Acessa |
|---|---|---|
| **ADMIN** | Dono ou gestor comercial | Tudo, inclusive equipe, configurações e eliminação de dados (LGPD) |
| **VENDEDOR** | Time de vendas | Clientes, negociações, pedidos e produtos |
| **ATENDENTE** | Atendimento e pré-venda | Cadastro e qualificação de clientes e leads |
| **TECNICO** | Avaliação de aparelhos | Dispositivos usados recebidos na troca |

A autorização de verdade é feita no backend. Esconder um menu no frontend é só conforto
visual.

---

## Stack

| Camada | Tecnologia |
|---|---|
| **Backend** | NestJS 11 · TypeScript · Prisma 7 (`@prisma/adapter-pg`) · PostgreSQL 16 |
| **Autenticação** | JWT (`@nestjs/jwt` + Passport) · senhas com bcrypt |
| **Validação** | class-validator · class-transformer · `ValidationPipe` global com `whitelist` |
| **Documentação da API** | Swagger em `/docs` |
| **Frontend** | React 18 · Vite 5 · TypeScript |
| **Interface** | Material UI 9 com tema próprio · MUI X Premium (`DataGridPremium`) |
| **Arrastar e soltar** | `@dnd-kit/core` + `@dnd-kit/sortable` (quadro de negociações, com suporte a teclado) |
| **Importação e exportação** | csv-parse (servidor) · ExcelJS (XLSX) · PapaParse (CSV) |
| **Testes** | Jest (backend) · Vitest + Testing Library (frontend) |
| **Infraestrutura de desenvolvimento** | Docker Compose (Postgres + API + App) |

---

## Arquitetura

```mermaid
flowchart LR
    subgraph Navegador
        APP["apps/app<br/>SPA React + MUI"]
    end
    subgraph Servidor
        API["apps/api<br/>NestJS REST"]
    end
    DB[(PostgreSQL)]

    APP -- "HTTP/JSON<br/>Authorization: Bearer JWT" --> API
    API -- Prisma --> DB
```

**Backend** em camadas: `Controller → Service → Prisma → PostgreSQL`. O controller só cuida da
rota e da validação de entrada. As regras de negócio ficam no service. Toda rota nasce
protegida por três guards globais, nesta ordem: `JwtAuthGuard`, `RolesGuard` e
`MustChangePasswordGuard`. Para uma rota ser pública, ela precisa do decorator `@Public()`.

**Frontend**: as páginas só orquestram. As chamadas HTTP passam todas por
`src/api/http.ts`, que injeta o token, padroniza os erros e faz logout automático quando
recebe um 401. A identidade visual fica no tema em `src/theme/`.

### Estrutura do repositório

```
mmtcrm-monorepo/
├── apps/
│   ├── api/                 Backend NestJS
│   │   ├── prisma/          schema.prisma, migrations e seed
│   │   └── src/             auth, users, clients, negotiations, quotations,
│   │                        orders, products, used-devices, settings, erasure
│   └── app/                 Frontend React
│       └── src/             pages, components, api, theme, types, hooks, utils
└── docker-compose.yml       Postgres + API + App para desenvolvimento
```

Os dois apps nasceram em repositórios separados e foram unidos por `git subtree`. Cada um
tem o próprio `package.json` e `node_modules`. Não há workspace npm compartilhado.

---

## Como rodar

### Pré-requisitos

- **Node.js 22** (a mesma versão das imagens Docker)
- **Docker** e **Docker Compose**, para o caminho mais rápido ou só para o banco
- Opcional: uma chave **MUI X Premium**. Sem ela tudo funciona, mas as grades exibem uma
  marca d'água de licença.

### 1. Clonar e criar os arquivos de ambiente

```bash
git clone https://github.com/GuiMarobo/mmtcrm-monorepo.git
cd mmtcrm-monorepo

cp apps/api/.env.example apps/api/.env
cp apps/app/.env.example apps/app/.env
```

Em `apps/api/.env`, troque o `JWT_SECRET` por um valor aleatório:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 2A. Subir tudo com Docker (recomendado)

```bash
docker compose up -d --build
docker compose exec api npx prisma db seed     # cria o admin e as configurações iniciais
```

O container da API aplica as migrations sozinho ao subir. Com Docker, o `DATABASE_URL` do
`.env` é sobrescrito pelo `docker-compose.yml` e já aponta para o Postgres do compose.

### 2B. Rodar localmente, sem Docker para os apps

Suba só o banco (ou use um PostgreSQL seu):

```bash
docker compose up -d postgres
```

Se usar o Postgres do compose, deixe em `apps/api/.env`:

```
DATABASE_URL="postgresql://postgres:root@localhost:5432/mmturbana?schema=public"
```

Backend:

```bash
cd apps/api
npm install
npx prisma migrate deploy    # aplica as migrations
npx prisma generate          # gera o client tipado
npx prisma db seed           # cria o admin e as configurações iniciais
npm run start:dev
```

Frontend, em outro terminal:

```bash
cd apps/app
npm install
npm run dev
```

### 3. Acessar

| O quê | Onde |
|---|---|
| Aplicação | http://localhost:5173 |
| API | http://localhost:3000 |
| Swagger | http://localhost:3000/docs |

**Login inicial (criado pelo seed):** `admin@mmturbana.com` / `admin12345`

> Troque essa senha assim que entrar. Usuários criados pelo admin são obrigados a trocar a
> senha no primeiro acesso: até lá, a API responde 403 em todas as rotas, menos na de troca
> de senha.

### Variáveis de ambiente

**`apps/api/.env`**

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Conexão com o PostgreSQL. **Obrigatória**: a API não sobe sem ela |
| `JWT_SECRET` | Chave de assinatura do token |
| `JWT_EXPIRES_IN` | Validade do token (padrão `7d`) |
| `PORT` | Porta da API (padrão `3000`) |
| `CORS_ORIGIN` | Origem permitida. Em desenvolvimento, `*` |

**`apps/app/.env`**

| Variável | Para quê |
|---|---|
| `VITE_API_URL` | Endereço da API (padrão `http://localhost:3000`) |
| `VITE_MUI_LICENSE_KEY` | Chave MUI X Premium. Sem ela, as grades mostram uma marca d'água |

---

## Comandos úteis

| Onde | Comando | Faz |
|---|---|---|
| `apps/api` | `npm run start:dev` | API em modo watch |
| `apps/api` | `npm test` | Testes unitários (Jest) |
| `apps/api` | `npm run lint` | ESLint com correção automática |
| `apps/api` | `npm run build` | Build de produção |
| `apps/api` | `npx prisma migrate dev --name <nome>` | Cria uma migration nova |
| `apps/api` | `npx prisma studio` | Abre o banco no navegador |
| `apps/app` | `npm run dev` | Frontend com hot reload |
| `apps/app` | `npm test` | Testes de componentes (Vitest) |
| `apps/app` | `npm run build` | `tsc` + `vite build`, que também serve de checagem de tipos |

Antes de abrir um PR:

```bash
cd apps/api && npm run lint && npm test && npm run build
cd ../app && npm test && npm run build
```

---

## Como o projeto é conduzido

- **Desenvolvimento orientado a especificação.** Toda funcionalidade relevante passa por uma
  especificação (o quê e por quê), depois por um plano técnico (como) e por uma lista de
  tarefas verificáveis, antes de virar código.
- **Decisões registradas.** Escolhas entre alternativas reais viram ADRs (*Architecture
  Decision Records*), que guardam o motivo de cada decisão. Exemplos: roteamento por estado
  em vez de React Router, adoção do MUI no lugar de uma biblioteca própria e exclusão lógica
  com eliminação LGPD separada.
- **Modelagem formal.** Casos de uso no padrão RUP e diagramas UML de sequência e de estado
  para todos os casos de uso, modelados no Astah.

---

## Autor

Desenvolvido por **Guilherme Marobo F. Martins** ([@GuiMarobo](https://github.com/GuiMarobo)),
estudante de Engenharia de Software na UniFil, como projeto de estágio para a
**MMT Urbana Serviços Digitais LTDA**.