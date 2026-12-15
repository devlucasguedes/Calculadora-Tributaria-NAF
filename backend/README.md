# 💻 Calculadora Tributária NAF - Backend API

Esta pasta contém o servidor backend (API REST) da Calculadora Tributária NAF, responsável pelas regras de negócio fiscais (PF vs PJ), validação de entradas, autenticação de usuários e persistência de dados.

## 🛠️ Tecnologias e Dependências
- **Runtime & Framework:** Node.js com Express.
- **ORM & Banco de Dados:** Prisma ORM (`@prisma/client` / `prisma`) integrado ao PostgreSQL.
- **Segurança:** BCrypt (`bcryptjs`) para hash de senhas e JSON Web Token (`jsonwebtoken`) para autenticação.
- **Documentação:** Swagger UI (`swagger-ui-express`) e especificação OpenAPI 3.0.3.
- **Testes:** `node:test` (regressão), Jest e Supertest (integração HTTP).

---

## 🚀 Instalação, Configuração e Execução

### Opção 1: Execução Automatizada via Docker (Recomendado)
1. **Configure o arquivo `.env` na raiz do repositório (`Calculadora-Tributaria-NAF/.env`):**
   Copie o arquivo de exemplo da raiz e ajuste as portas/credenciais se necessário:
   ```bash
   cp .env.example .env
   ```
   *(No PowerShell: `Copy-Item .env.example .env`)*

2. **Na raiz do repositório, construa e suba os containers:**
   ```bash
   docker compose up --build
   ```

Ao iniciar o container do backend, o script `start.sh` executa automaticamente:
1. `npx prisma migrate deploy` (aplicação das migrations);
2. `npx prisma generate` (geração do client Prisma);
3. `npx prisma db seed` (carga inicial de profissões e parâmetros fiscais);
4. `npm start` (inicialização do servidor Express na porta `3000`).

---

### Opção 2: Execução Local (Passo a Passo)

1. **Acesse a pasta do backend e instale as dependências:**
   ```bash
   cd backend
   npm install
   ```

2. **Configure as variáveis de ambiente (Banco de Dados e JWT):**
   Crie um arquivo `.env` dentro de `backend/` (você pode copiar de `backend/.env.example`) com a string de conexão do PostgreSQL e a chave secreta do JWT:
   ```env
   BACKEND_PORT=3000
   DATABASE_URL="postgresql://usuario:senha@localhost:5432/calculadora_naf?schema=public"
   JWT_SECRET="sua_chave_secreta_jwt"
   ```

3. **Execute as migrations do banco de dados:**
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```
   *(Em ambiente de desenvolvimento, também é possível usar `npx prisma migrate dev`.)*

4. **Execute a carga inicial (Seed):**
   Popula o banco de dados com o catálogo de profissões (`psicologo`, `arquiteto`, `advogado`, `medico`, `dentista`) e os parâmetros tributários de 2026:
   ```bash
   npx prisma db seed
   ```

5. **Inicie o servidor Express:**
   ```bash
   npm start
   ```
   O servidor ficará disponível em `http://localhost:3000`.

---

## ⚠️ Validação e Padrão de Respostas de Erro

Todas as respostas de erro da API seguem **exatamente o mesmo formato JSON**, com mensagem descritiva:

```json
{
  "error": "Mensagem descritiva do erro ocorrido."
}
```

### Regras de Validação e Status HTTP
- **`400 Bad Request`:**
  - JSON malformado no corpo da requisição;
  - Campos obrigatórios ausentes ou com formato inválido;
  - Renda mensal menor ou igual a zero (`<= 0`) ou superior ao limite vigente (`R$ 15.000,00`);
  - Custos mensais negativos (`< 0`);
  - Profissão inexistente ou inativa no catálogo;
  - Ausência de `folhaPagamento` quando a profissão selecionada exigir cálculo de Fator R (ex.: `psicologo`, `arquiteto`).
- **`401 Unauthorized`:** Token JWT ausente, malformado, expirado, inválido ou credenciais de login incorretas.
- **`404 Not Found`:** Rota inexistente ou recurso solicitado não encontrado (ex.: ano sem parâmetros cadastrados ou simulação inexistente/pertencente a outro usuário).
- **`500 Internal Server Error`:** Erros não previstos na aplicação, capturados por um middleware único global (`src/middlewares/errorHandler.js`) sem expor stack traces internos.
- **`503 Service Unavailable`:** Falha temporária de comunicação com o banco de dados ou parâmetros fiscais incompletos no cadastro.

---

## 📡 Relação de Endpoints (Exemplos de Requisição e Resposta)

> **Documentação Interativa:** Com o servidor rodando, acesse `http://localhost:3000/docs` (Swagger UI) ou `http://localhost:3000/openapi.json` (contrato OpenAPI 3.0.3).

### 1. Disponibilidade (`GET /health`)
Verifica se o servidor HTTP está online (rota pública).

- **Requisição:**
  ```http
  GET /health HTTP/1.1
  Host: localhost:3000
  ```
- **Resposta (`200 OK`):**
  ```json
  {
    "status": "ok"
  }
  ```

---

### 2. Cadastro de Usuário (`POST /auth/register`)
Cria uma nova conta de usuário (rota pública).

- **Requisição:**
  ```json
  {
    "name": "Lucas Guedes",
    "email": "lucas@exemplo.com",
    "password": "SenhaForte@2026"
  }
  ```
- **Resposta (`201 Created`):**
  ```json
  {
    "message": "Usuário cadastrado com sucesso!",
    "user": {
      "id": "e4c9ec80-9307-43d0-8b2a-55d823117195",
      "name": "Lucas Guedes",
      "email": "lucas@exemplo.com",
      "createdAt": "2026-12-15T02:00:00.000Z"
    }
  }
  ```
- **Erro de Validação (`400 Bad Request`):**
  ```json
  {
    "error": "Este e-mail já está cadastrado."
  }
  ```

---

### 3. Autenticação / Login (`POST /auth/login`)
Autentica o usuário e retorna o token JWT válido por 24 horas (rota pública).

- **Requisição:**
  ```json
  {
    "email": "lucas@exemplo.com",
    "password": "SenhaForte@2026"
  }
  ```
- **Resposta (`200 OK`):**
  ```json
  {
    "message": "Login realizado com sucesso!",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "e4c9ec80-9307-43d0-8b2a-55d823117195",
      "name": "Lucas Guedes",
      "email": "lucas@exemplo.com"
    }
  }
  ```

---

### 4. Perfil do Usuário Autenticado (`GET /auth/me`)
Retorna os dados do usuário dono do token JWT enviado no cabeçalho `Authorization: Bearer <token>`.

- **Requisição:**
  ```http
  GET /auth/me HTTP/1.1
  Host: localhost:3000
  Authorization: Bearer <token>
  ```
- **Resposta (`200 OK`):**
  ```json
  {
    "message": "Você está autenticado!",
    "user": {
      "id": "e4c9ec80-9307-43d0-8b2a-55d823117195",
      "name": "Lucas Guedes",
      "email": "lucas@exemplo.com"
    }
  }
  ```

---

### 5. Catálogo de Profissões (`GET /api/profissoes`)
Lista as profissões ativas cadastradas no banco e indica se utilizam Fator R (rota pública).

- **Requisição:**
  ```http
  GET /api/profissoes HTTP/1.1
  Host: localhost:3000
  ```
- **Resposta (`200 OK`):**
  ```json
  [
    {
      "codigo": "psicologo",
      "nome": "Psicólogo(a)",
      "anexo": "III",
      "utilizaFatorR": true,
      "permiteComparativo": true,
      "ordem": 1
    },
    {
      "codigo": "arquiteto",
      "nome": "Arquiteto(a)",
      "anexo": "III",
      "utilizaFatorR": true,
      "permiteComparativo": true,
      "ordem": 2
    },
    {
      "codigo": "advogado",
      "nome": "Advogado(a)",
      "anexo": "IV",
      "utilizaFatorR": false,
      "permiteComparativo": true,
      "ordem": 3
    }
  ]
  ```

---

### 6. Parâmetros Tributários por Ano (`GET /api/parametros?ano=2026`)
Retorna tabelas de IRPF, INSS, Simples Nacional e CBS/IBS vigentes para o ano consultado (rota pública).

- **Requisição:**
  ```http
  GET /api/parametros?ano=2026 HTTP/1.1
  Host: localhost:3000
  ```
- **Resposta (`200 OK`):**
  ```json
  {
    "ano": 2026,
    "limiteRendaMensal": 15000,
    "previdencia": {
      "piso": 1621,
      "teto": 8475.55,
      "aliquotaAutonomo": 0.2,
      "aliquotaComplemento": 0.2,
      "aliquotaPatronalAnexoIV": 0.2
    },
    "pf": {
      "descontoSimplificadoMensal": 607.2,
      "deducaoDependente": 189.59
    },
    "pj": {
      "salarioMinimo": 1621,
      "percentualProLabore": 0.28,
      "aliquotaInss": 0.11
    }
  }
  ```
- **Erro quando o ano não existe (`404 Not Found`):**
  ```json
  {
    "error": "Parâmetros tributários não encontrados para o ano 2030."
  }
  ```

---

### 7. Criar e Salvar Simulação Tributária (`POST /api/simulacoes`)
Executa o comparativo completo PF vs PJ, gera os pontos do gráfico de ponto de equilíbrio e salva a memória de cálculo na conta autenticada. Requer `Authorization: Bearer <token>`.

- **Requisição (Profissão com Fator R — Ex.: `psicologo`):**
  ```json
  {
    "profissao": "psicologo",
    "ano": 2026,
    "rendaMensal": 10000,
    "custosMensais": 1000,
    "folhaPagamento": 2800,
    "modoFatorR": "previsao",
    "cumpreObrigacoesAcessorias": true
  }
  ```
- **Resposta (`201 Created`):**
  ```json
  {
    "simulacao": {
      "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "tipoProfissao": "psicologo",
      "faturamento": 10000,
      "custos": 1000,
      "ano": 2026,
      "impostoPF": 2795.22,
      "impostoPJ": 908,
      "melhorOpcao": "Pessoa Jurídica (PJ)",
      "economiaMensal": 1887.22,
      "createdAt": "2026-12-07T12:00:00.000Z"
    },
    "memoria": {
      "versao": 2,
      "ano": 2026,
      "comparativo": {
        "equivalente": false,
        "economiaMensal": 1887.22,
        "melhorOpcao": "Pessoa Jurídica (PJ)",
        "rendaLiquidaPF": 6204.78,
        "rendaLiquidaPJ": 8092,
        "siglaVencedora": "PJ"
      },
      "pf": {
        "imposto": 1100.11,
        "inss": 1695.11,
        "total": 2795.22,
        "rendaLiquida": 6204.78
      },
      "pj": {
        "simples": 600,
        "salarioBase": 2800,
        "inss": 308,
        "irrfProLabore": 0,
        "cpp": 0,
        "total": 908,
        "rendaLiquida": 8092,
        "anexo": "III"
      }
    },
    "pontoEquilibrio": {
      "ano": 2026,
      "rendaSimulada": 10000,
      "custosFixos": 1000,
      "profissao": "psicologo",
      "rendaMinima": 0,
      "rendaMaxima": 15000
    }
  }
  ```
- **Exemplos de Erros de Validação (`400 Bad Request`):**
  - Renda $\le 0$ ou $> \text{R\$ } 15.000,00$:
    ```json
    {
      "error": "A renda mensal deve ser maior que zero e de até R$ 15.000,00."
    }
    ```
  - Custos negativos:
    ```json
    {
      "error": "Custos mensais: informe um valor não negativo com até duas casas decimais."
    }
    ```
  - Profissão inexistente:
    ```json
    {
      "error": "Profissão não disponível no catálogo."
    }
    ```
  - Ausência de folha de pagamento para profissão que exige Fator R:
    ```json
    {
      "error": "Informe a folha mensal/pró-labore para a profissão selecionada. Use 0 se não houver folha."
    }
    ```

---

### 8. Listar Histórico de Simulações (`GET /api/simulacoes`)
Lista todas as simulações salvas do usuário autenticado. Requer `Authorization: Bearer <token>`.

- **Requisição:**
  ```http
  GET /api/simulacoes HTTP/1.1
  Host: localhost:3000
  Authorization: Bearer <token>
  ```
- **Resposta (`200 OK`):**
  ```json
  [
    {
      "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "tipoProfissao": "psicologo",
      "faturamento": 10000,
      "custos": 1000,
      "ano": 2026,
      "impostoPF": 2795.22,
      "impostoPJ": 908,
      "melhorOpcao": "Pessoa Jurídica (PJ)",
      "economiaMensal": 1887.22,
      "createdAt": "2026-12-07T12:00:00.000Z"
    }
  ]
  ```

---

### 9. Consultar Simulação Específica (`GET /api/simulacoes/:id`)
Retorna os detalhes e a memória de cálculo original de uma simulação do usuário autenticado. Requer `Authorization: Bearer <token>`.

- **Requisição:**
  ```http
  GET /api/simulacoes/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa HTTP/1.1
  Host: localhost:3000
  Authorization: Bearer <token>
  ```
- **Resposta (`200 OK`):** Retorna o objeto completo da simulação com `memoria` e `entrada`.
- **Erro quando o ID não existe ou pertence a outra conta (`404 Not Found`):**
  ```json
  {
    "error": "Simulação não encontrada."
  }
  ```

---

### 10. Excluir Simulação (`DELETE /api/simulacoes/:id`)
Remove permanentemente uma simulação pertencente ao usuário autenticado. Requer `Authorization: Bearer <token>`.

- **Requisição:**
  ```http
  DELETE /api/simulacoes/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa HTTP/1.1
  Host: localhost:3000
  Authorization: Bearer <token>
  ```
- **Resposta (`204 No Content`):** Corpo vazio.

---

### 11. Endpoints Legados (`POST /calculos` e `GET /calculos/historico`)
Mantidos para retrocompatibilidade com versões anteriores do cliente (requerem `Authorization: Bearer <token>`):
- `POST /calculos`: recebe `{ "tipoProfissao": "advogado", "faturamento": 9000, "custos": 1500, "ano": 2026 }` e retorna `{ "message", "calculo", "memoria", "pontoEquilibrio" }` (`201 Created`).
- `GET /calculos/historico`: retorna a lista de simulações do usuário autenticado (`200 OK`).

---

## 🧪 Testes Automatizados e Validação do Contrato

Dentro da pasta `backend/`:

```bash
# Executa os 87 testes de regressão (node:test) + 8 testes HTTP de integração (Jest/Supertest)
npm test

# Executa apenas a suíte HTTP (Jest + Supertest)
npm run test:api

# Valida o contrato OpenAPI 3.0.3 e as rotas do Swagger
npm run docs:validate
```