# 🧮 Calculadora Tributária NAF - Comparativo PF vs PJ (2026)

Este projeto consiste em uma aplicação web full-stack desenvolvida para o **Núcleo de Apoio Contábil e Fiscal (NAF)**. O objetivo é automatizar a simulação e análise de vantagem tributária para prestadores de serviços autônomos (**Psicologia, Arquitetura e Advocacia**), comparando os cenários de atuação como Pessoa Física (IRPF/Livro Caixa) e Pessoa Jurídica (Simples Nacional/Fator R) com base nas regras fiscais do ano-calendário **2026**.

## 🏗️ Estrutura do Projeto
* **/frontend**: Interface do usuário desenvolvida em ReactJS, Vite e Tailwind CSS.
* **/backend**: Servidor Node.js com Express, Prisma ORM e banco de dados PostgreSQL.

## 🚀 Como Executar o Ecossistema Completo (Via Docker)
A forma recomendada e homologada de rodar o projeto completo (Frontend, Backend e Banco de Dados) é utilizando o Docker Compose a partir da raiz:

### 📋 Pré-requisitos
* Docker Desktop instalado e ativo.

### 🔌 Passo a Passo
1. Na raiz do projeto, construa as imagens e inicie os serviços orquestrados:
   ```bash
   docker compose up --build
   ```
2. O Docker irá configurar e subir automaticamente:
* Frontend: http://localhost:5173
* Backend: http://localhost:3000
* Banco de Dados: PostgreSQL (Instância interna)

_Nota: Para instruções de desenvolvimento isolado ou scripts específicos de cada serviço, consulte os arquivos README de suas respectivas pastas._

## Documentação interativa da API

Com o backend atualizado em execução, abra [Swagger UI](http://localhost:3000/docs) para consultar e testar os endpoints. O [contrato OpenAPI em JSON](http://localhost:3000/openapi.json) está disponível para importação. Se configurou outra porta para o backend, ajuste os links.

Para usar as rotas protegidas, faça login em `POST /auth/login` e cole o token no botão **Authorize**. Consulte o [roteiro de apresentação e validação da documentação](backend/README.md#documentação-interativa-swaggeropenapi).

## Catálogo e parâmetros tributários

O frontend consulta `GET /api/profissoes` e `GET /api/parametros?ano=2026`. Profissões e valores tributários são mantidos no PostgreSQL; o cadastro inicial de 2026 é aplicado uma única vez pelas migrações. PF, PJ e Comparativo permitem escolher o ano e bloqueiam cálculos quando não há parâmetros cadastrados. Consulte o [contrato da API, exemplos de atualização e limites do simulador](docs/catalogo-tributario.md).

## API — endpoints principais

| Método | Rota | Auth | Descrição |
| --- | --- | --- | --- |
| GET | `/health` | não | Disponibilidade (`200 {"status":"ok"}`) |
| GET | `/docs` · `/openapi.json` | não | Swagger UI / contrato OpenAPI |
| POST | `/auth/register` · `/auth/login` | não | Cadastro e login (JWT) |
| GET | `/api/profissoes` | não | Profissões e uso do Fator R |
| GET | `/api/parametros?ano=2026` | não | Parâmetros tributários do ano |
| POST | `/api/simulacoes` | sim | Calcula PF x PJ no servidor e salva |
| GET | `/api/simulacoes` | sim | Histórico; filtros `profissao`, `de`, `ate`; paginação `pagina`, `limite` (total em `X-Total-Count`) |
| GET/DELETE | `/api/simulacoes/:id` | sim | Consultar / excluir uma simulação |
| POST | `/api/simulacoes/:id/email` | sim | Envia o comparativo salvo por e-mail |
| POST | `/api/contato` | não | Mensagem de contato para o NAF |

Exemplo de criação de simulação:

```bash
curl -X POST http://localhost:3000/api/simulacoes \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"profissao":"psicologo","ano":2026,"rendaMensal":10000,"custosMensais":1000,"folhaPagamento":2800,"proLabore":2800,"modoFatorR":"previsao","cumpreObrigacoesAcessorias":true}'
# 201 -> { "simulacao": {...}, "memoria": {...}, "pontoEquilibrio": {...} }
```

### Validação e formato de erros

Toda resposta de erro segue o mesmo formato: `{ "error": "mensagem descritiva" }`.

- `400` — renda ≤ 0 ou acima do limite (R$ 15.000/mês em 2026), custos negativos,
  profissão inexistente, folha/pró-labore ausente em profissão com Fator R,
  filtros/paginação inválidos, JSON malformado.
- `401` — token ausente, malformado, inválido ou de conta removida.
- `404` — recurso ou rota inexistente.
- `413` — corpo JSON acima do limite.
- `500`/`503` — erro interno/indisponibilidade, sem vazar detalhes internos
  (middleware único de erros em `backend/src/middlewares/errorHandler.js`).

## E-mail (comparativo e contato NAF)

Configure no `.env` do backend: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` e `NAF_EMAIL` (ver `backend/.env.example`).
Sem `SMTP_HOST`, os envios funcionam em **modo simulado**: são registrados no
log e a API responde `202 { "enviado": false, "modo": "simulado" }`.

## Testes

```bash
cd backend  && npm ci && npm test   # regressão (node:test) + API (Jest/Supertest)
cd frontend && npm ci && npm test   # regressão + React Testing Library (Vitest)
```

Os testes não exigem PostgreSQL: o Prisma é substituído por mocks.

## Publicação em nuvem

Frontend na Vercel, backend Docker no Render (`render.yaml`) e PostgreSQL no
Neon, com deploy automático a cada push na `main`. Passo a passo em
[`docs/deploy.md`](docs/deploy.md).
