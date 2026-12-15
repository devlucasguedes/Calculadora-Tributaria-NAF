# 💻 Calculadora Tributária NAF - Backend API

Esta pasta contém o servidor backend (API REST) da Calculadora Tributária, responsável pelas regras de negócio fiscais, autenticação de usuários e persistência de dados.

## 🛠️ Tecnologias e Dependências
* **Runtime & Framework:** Node.js com Express.
* **ORM & Banco de Dados:** Prisma ORM integrado ao PostgreSQL via Docker.
* **Segurança:** BCrypt (criptografia de senhas) e JSON Web Token (JWT para autenticação de sessões).
* **Desenvolvimento:** Nodemon com suporte a *Legacy Watch* para sincronização instantânea em containers.

## 🔑 Funcionalidades e Regras de Negócio Implementadas
* **Autenticação:** Cadastro de usuários com hash seguro e geração de tokens JWT no login.
* **Motor Fiscal (2026):**
  * **Pessoa Física:** Cálculo progressivo do IRPF 2026 deduzindo despesas operacionais escrituradas via Livro Caixa.
  * **Pessoa Jurídica:** Apuração do Simples Nacional considerando Anexo IV (Advocacia) e Anexo III com Fator R ativo (Psicologia/Arquitetura), somado ao recolhimento obrigatório do INSS sobre pró-labore baseado no salário mínimo vigente de 2026 ($R\$\,1.621,00$).
* **Histórico:** Salvamento automático e consulta de simulações tributárias atreladas de forma relacional ao ID do usuário autenticado.

## Verificação de disponibilidade

`GET /health` é um endpoint público, sem autenticação, que retorna HTTP `200` com o corpo `{"status":"ok"}` quando o servidor Express está disponível. A rota não consulta o banco de dados.

Com o backend em execução, verifique o endpoint durante a apresentação:

```bash
curl -i http://localhost:3000/health
```

Substitua `3000` pela porta configurada no seu ambiente, se necessário.

## Documentação interativa Swagger/OpenAPI

Com o backend atualizado e em execução:

- **Swagger UI:** [http://localhost:3000/docs](http://localhost:3000/docs).
- **Contrato OpenAPI 3.0.3 em JSON:** [http://localhost:3000/openapi.json](http://localhost:3000/openapi.json), também importável em ferramentas compatíveis com OpenAPI.

Substitua `3000` pela porta do backend. A interface e o contrato são públicos e não consultam o banco. Os assets do Swagger são servidos localmente pelo Express; o botão **Try it out** usa o mesmo servidor e porta da documentação, inclusive quando `BACKEND_PORT` é alterado. As chamadas aos endpoints que usam dados exigem PostgreSQL configurado e migrações aplicadas.

### Usar na apresentação

1. Abra **Disponibilidade → GET /health**, clique em **Try it out** e **Execute**: deve retornar `200` com `{"status":"ok"}`.
2. Em **Autenticação**, use `POST /auth/register` para criar uma conta de demonstração e `POST /auth/login` para obter o JWT. Os campos de exemplo são fictícios e podem ser editados.
3. Copie o campo `token` da resposta do login. Clique em **Authorize**, cole somente o token (sem `Bearer`) e confirme. O Swagger adiciona o cabeçalho `Authorization: Bearer ...` nas rotas protegidas; a autorização não é persistida após recarregar a página.
4. Consulte `/api/profissoes` e `/api/parametros?ano=2026`. Crie uma simulação em `POST /api/simulacoes` usando um dos exemplos de previsão mensal, profissão sem Fator R ou histórico real.
5. Use o `id` retornado para consultar ou excluir a simulação. `DELETE` retorna `204` sem corpo e a consulta posterior retorna `404`.

**Execute envia requisições reais:** cadastro e criação gravam no banco, e a exclusão é permanente. O JWT vale por um dia; se expirar ou a conta for removida, faça login novamente.

As 13 operações atuais estão documentadas com schemas, parâmetros, exemplos, autenticação e status HTTP. As rotas `/calculos` e `/calculos/historico` aparecem no grupo **Legado**, marcadas como obsoletas para novos clientes; o contrato antigo continua disponível. Valores e limites dos exemplos representam o cadastro inicial de 2026 e não substituem o banco. A resposta de exemplo da simulação abrevia os pontos do gráfico.

### Manter e validar o contrato

- `src/docs/openapi.js`: operações, segurança, respostas e exemplos de requisição.
- `src/docs/schemas.js`: modelos de entrada e saída.
- `src/docs/examples/`: exemplos fixos de parâmetros e simulação, usados somente na documentação.
- `src/routes/documentacaoRoutes.js`: publicação do JSON e da interface.

Após instalar as dependências do backend, execute:

```bash
npm run docs:validate
```

O comando valida a especificação e suas referências com Swagger Parser e verifica a publicação do JSON, HTML e assets da interface, sem depender do banco. O GitHub Actions executa essa validação além das suítes de testes existentes. Ao alterar o contrato dos endpoints, atualize operações, schemas e exemplos correspondentes.

## Testes automatizados com Jest e Supertest

A suíte `tests/endpoints.test.js` contém **8 testes HTTP com Jest e Supertest**:

| Endpoint | Cenário |
| --- | --- |
| `GET /health` | Disponibilidade sem depender do banco ou de autenticação. |
| `GET /api/profissoes` | Catálogo e indicação de uso do Fator R. |
| `GET /api/parametros` | Parâmetros do ano consultado. |
| `POST /api/simulacoes` | Rejeição de requisição sem autenticação. |
| `POST /api/simulacoes` | Cálculo do comparativo e persistência da memória, ignorando resultados forjados. |
| `GET /api/simulacoes` | Listagem limitada ao usuário autenticado. |
| `GET /api/simulacoes/:id` | Consulta da memória original, sem recálculo. |
| `DELETE /api/simulacoes/:id` | Exclusão da simulação própria com resposta 204. |

Na raiz do repositório:

```bash
cd backend
npm ci
npm run test:api
```

Não é necessário iniciar o backend, Docker ou PostgreSQL, nem configurar `.env`. O Supertest usa a aplicação Express exportada por `src/app.js` e abre portas temporárias durante os testes. Rotas, controladores, serviços e autenticação JWT são reais; somente o módulo Prisma é substituído por mocks, reiniciados antes de cada teste. Assim, a suíte valida o contrato HTTP e a integração das camadas da aplicação, mas não verifica migrações nem persistência em um PostgreSQL real.

`src/server.js` continua responsável por iniciar o servidor na porta `BACKEND_PORT` (ou `3000`). Os testes importam `src/app.js` sem iniciar esse servidor fixo.

Para executar também os 87 testes de regressão já existentes:

```bash
npm test
```

`npm run test:regression` executa apenas a suíte anterior, baseada em `node:test`. O GitHub Actions executa as duas suítes em etapas separadas a cada PR para `main` e nos pushes para `main` e `dev`.

## Projeção do ponto de equilíbrio

`POST /calculos` mantém a resposta `calculo` e acrescenta `pontoEquilibrio`, com amostras das curvas, raízes estimadas, faixas favoráveis à PJ e parâmetros da simulação. Apenas o cálculo solicitado é persistido; as amostras do gráfico não geram registros no banco.

`src/services/tributacao.js` concentra as regras anteriormente implementadas no controller. A projeção varia a renda entre R$ 0 e R$ 15.000 e mantém os custos dedutíveis fixos. Considera as mudanças de faixa do IRPF e o piso do pró-labore ao encontrar os cruzamentos das funções lineares por intervalo. As amostras incluem os limites das faixas, os cruzamentos e a renda informada.

O modelo mantém as alíquotas e hipóteses atuais do projeto, sem representar uma atualização da legislação. Não inclui custos de abertura/manutenção da PJ ou honorários contábeis. Profissões fora do comparativo e parâmetros fora do domínio retornam `pontoEquilibrio: null`.

Execute `npm test` nesta pasta para verificar valores de regressão, cruzamentos antes/depois da mudança do pró-labore, ausência de vantagem para PJ, igualdade no teto e consistência das faixas.

## Organização da autenticação

`src/routes/authRoutes.js` associa os caminhos de cadastro, login e perfil aos controladores. `src/controllers/authController.js` recebe as requisições, chama o serviço e define os status e corpos das respostas HTTP. `src/services/authService.js` concentra as validações de cadastro/login, o hash e a verificação de senhas, a emissão de JWT e as consultas ao banco para esses fluxos. Os erros esperados do serviço são traduzidos em respostas HTTP pelo controlador.

`GET /auth/me` passa pelo middleware de autenticação e chama o controlador para consultar o perfil no serviço. O middleware mantém a validação do token e da existência do usuário da sessão.

`npm test` também executa testes HTTP de cadastro, login e perfil com Express, BCrypt e JWT reais e banco simulado, verificando as respostas, a proteção das rotas e o tratamento de falhas sem gravar dados reais.

## 🚀 Execução Local (Desenvolvimento Isolado)

Se o banco for recriado, o navegador pode manter um token de uma conta que não existe mais. As rotas protegidas verificam a existência do usuário e retornam 401 nesse caso; o frontend limpa a sessão e abre o login com uma mensagem. Cadastre a conta novamente se o banco estiver vazio. Uma falha de conexão com o banco retorna 503 e mantém a sessão para uma nova tentativa.

Os testes de autenticação usam um banco simulado, sem gravar dados reais. Execute `npm ci` e `npm test` para verificar também tokens inválidos, contas inexistentes e indisponibilidade do banco.

Se houver a necessidade de rodar o servidor Express isoladamente fora do Docker local:

### Passo a Passo
1. Certifique-se de estar na pasta correta:
```bash
cd backend
```
2. Instale as dependências locais:
  ```bash
  npm install
  ```
3. Configure a variável de ambiente criando um arquivo .env com a sua string de conexão para um banco PostgreSQL local:
  ```bash
  DATABASE_URL="postgresql://usuario:senha@localhost:5432/nome_banco?schema=public"
  ```
4. Execute as migrações do banco com o Prisma:
  ```bash
  npx prisma migrate dev
  ```
5. Inicie o servidor em modo de desenvolvimento:
  ```bash
  npm run dev
  ```

## Validação, erros padronizados, filtros e e-mail

- **Erros:** toda resposta de erro é `{ "error": "mensagem" }`. Rota inexistente
  retorna `404` JSON, JSON malformado `400`, corpo grande `413` e erro
  imprevisto `500` genérico, tudo pelo middleware único
  `src/middlewares/errorHandler.js` (registrado por último em `src/app.js`).
- **Histórico:** `GET /api/simulacoes` aceita `?profissao=&de=AAAA-MM-DD&ate=AAAA-MM-DD`
  e paginação `?pagina=1&limite=20` (máx. 100), com validação `400` e total no
  cabeçalho `X-Total-Count`. Sem parâmetros, retorna a lista completa.
- **E-mail:** `POST /api/simulacoes/:id/email` (autenticado) envia o comparativo
  salvo; `POST /api/contato` (público) encaminha mensagem ao `NAF_EMAIL` com
  `replyTo` do remetente. Transporte Nodemailer via `SMTP_HOST/PORT/SECURE/USER/PASS`
  e `MAIL_FROM`; sem SMTP, modo simulado com log e resposta `202`.
