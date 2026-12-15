# 🧮 Calculadora Tributária NAF - Comparativo PF vs PJ (2026)

Este projeto consiste em uma aplicação web full-stack desenvolvida para o **Núcleo de Apoio Contábil e Fiscal (NAF)**. O objetivo é automatizar a simulação e análise de vantagem tributária para prestadores de serviços autônomos (**Psicologia, Arquitetura e Advocacia**), comparando os cenários de atuação como Pessoa Física (IRPF/Livro Caixa) e Pessoa Jurídica (Simples Nacional/Fator R) com base nas regras fiscais do ano-calendário **2026**.

## 🏗️ Estrutura do Projeto
- **`/frontend`**: Interface do usuário desenvolvida em ReactJS, Vite e Tailwind CSS.
- **`/backend`**: Servidor Node.js com Express, Prisma ORM, Swagger/OpenAPI e banco de dados PostgreSQL.

---

## 🚀 Como Executar o Ecossistema Completo (Via Docker)
A forma recomendada e homologada de rodar o projeto completo (Frontend, Backend e Banco de Dados) é utilizando o Docker Compose a partir da raiz:

### 📋 Pré-requisitos
- Docker Desktop instalado e ativo.

### 🔌 Passo a Passo
1. Na raiz do projeto, crie o arquivo `.env` a partir do `.env.example` para configurar as portas e variáveis dos containers:
   ```bash
   cp .env.example .env
   ```
   *(No PowerShell: `Copy-Item .env.example .env`)*

2. Construa as imagens e inicie os serviços orquestrados:
   ```bash
   docker compose up --build
   ```
3. O Docker executa automaticamente as migrations, o seed inicial e sobe os serviços:
   - **Frontend:** http://localhost:5173
   - **Backend (API):** http://localhost:3000
   - **Swagger UI (Documentação interativa):** http://localhost:3000/docs
   - **Banco de Dados:** PostgreSQL (instância interna)

---

## ⚙️ Instalação e Execução Local do Backend (Sem Docker)

1. **Instalação das dependências:**
   ```bash
   cd backend
   npm install
   ```

2. **Configuração do banco de dados:**
   Crie o arquivo `backend/.env` (baseado em `backend/.env.example`) com a conexão do PostgreSQL e a chave JWT:
   ```env
   BACKEND_PORT=3000
   DATABASE_URL="postgresql://usuario:senha@localhost:5432/calculadora_naf?schema=public"
   JWT_SECRET="sua_chave_secreta_jwt"
   ```

3. **Execução das migrations:**
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

4. **Execução da carga inicial (Seed):**
   ```bash
   npx prisma db seed
   ```

5. **Execução do servidor:**
   ```bash
   npm start
   ```

---

## 📡 Relação de Endpoints e Padrão de Respostas

Todas as respostas de erro seguem o formato único `{ "error": "Mensagem descritiva..." }`:
- **`400 Bad Request`**: Dados inválidos (renda mensal $\le 0$ ou $> \text{R\$ } 15.000,00$, custos negativos, profissão inexistente, ausência de folha de pagamento quando exigido o Fator R ou JSON inválido).
- **`401 Unauthorized`**: Token JWT ausente, inválido ou expirado.
- **`404 Not Found`**: Rota ou recurso inexistente.
- **`500 Internal Server Error`**: Erro interno não previsto, capturado pelo middleware global de erros.

| Método | Endpoint | Autenticação | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Pública | Verifica a disponibilidade da API (`200`). |
| `POST` | `/auth/register` | Pública | Cadastra um novo usuário (`201` / `400`). |
| `POST` | `/auth/login` | Pública | Autentica o usuário e retorna o token JWT (`200` / `401`). |
| `GET` | `/auth/me` | Bearer JWT | Retorna o perfil do usuário autenticado (`200` / `401`). |
| `GET` | `/api/profissoes` | Pública | Lista o catálogo de profissões (`psicologo`, `arquiteto`, `advogado`, etc.) (`200`). |
| `GET` | `/api/parametros?ano=2026` | Pública | Retorna os parâmetros tributários do ano consultado (`200` / `400` / `404`). |
| `POST` | `/api/simulacoes` | Bearer JWT | Calcula comparativo PF vs PJ, ponto de equilíbrio e salva no histórico (`201` / `400`). |
| `GET` | `/api/simulacoes` | Bearer JWT | Lista as simulações salvas do usuário autenticado (`200`). |
| `GET` | `/api/simulacoes/:id` | Bearer JWT | Consulta uma simulação específica e sua memória de cálculo (`200` / `404`). |
| `DELETE` | `/api/simulacoes/:id` | Bearer JWT | Exclui uma simulação do usuário autenticado (`204` / `404`). |
| `POST` | `/calculos` | Bearer JWT | Endpoint legado de cálculo e salvamento (`201` / `400`). |
| `GET` | `/calculos/historico` | Bearer JWT | Endpoint legado de listagem de histórico (`200`). |

Para os payloads completos de requisição, respostas detalhadas e instruções de testes automatizados (`npm test` e `npm run docs:validate`), consulte **[backend/README.md](backend/README.md)** ou acesse **[http://localhost:3000/docs](http://localhost:3000/docs)** com o servidor em execução.