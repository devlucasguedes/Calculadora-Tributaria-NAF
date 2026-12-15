const schemas = require('./schemas');
const parametros = require('./examples/parametros2026.json');
const simulacao = require('./examples/simulacao2026.json');
const ref = nome => ({ $ref: `#/components/schemas/${nome}` });
const resposta = (description, schema, example) => ({ description, content: { 'application/json': { schema, ...(example ? { example } : {}) } } });
const erro = (description, message) => resposta(description, ref('Erro'), { error: message });
const corpo = (schema, examples) => ({ required: true, content: { 'application/json': { schema, examples } } });
const publico = { security: [] };
const autenticacao = {
  401: erro('JWT ausente, inválido, expirado ou de conta removida.', 'Token de acesso não fornecido.'),
  503: erro('Não foi possível validar a sessão ou acessar os dados.', 'Não foi possível validar a sessão. Tente novamente em instantes.'),
};
const jsonInvalido = {
  400: erro('Campos inválidos ou JSON malformado.', 'Envie um objeto JSON válido.'),
  413: erro('Corpo JSON acima do limite do Express (100 KB).', 'O corpo da requisição excede o tamanho permitido.'),
};
const cachePrivado = { 'Cache-Control': { schema: { type: 'string', example: 'private, no-store' }, description: 'Não armazenar dados privados em cache.' } };
const cachePublico = { 'Cache-Control': { schema: { type: 'string', example: 'no-store' }, description: 'Consultar o catálogo atualizado a cada requisição.' } };
const exemploEntrada = { profissao: 'psicologo', ano: 2026, rendaMensal: 10000, custosMensais: 1000, folhaPagamento: 2800, proLabore: 2800, modoFatorR: 'previsao', cumpreObrigacoesAcessorias: true };
const id = { name: 'id', in: 'path', required: true, description: 'UUID de uma simulação da conta autenticada, retornado na criação ou listagem.', schema: { type: 'string', format: 'uuid' } };
const errosHistorico = {
  ...autenticacao,
  400: erro('Identificador malformado.', 'Identificador de simulação inválido.'),
  404: erro('Registro inexistente ou pertencente a outra conta.', 'Simulação não encontrada.'),
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Calculadora Tributária NAF — API', version: '1.0.0',
    description: 'API de autenticação, catálogo tributário, simulações PF/PJ e histórico.\n\n' +
      'Para testar: cadastre uma conta, execute POST /auth/login, copie o campo token e use **Authorize** (somente o token, sem o prefixo Bearer). O JWT expira em 1 dia.\n\n' +
      'O botão **Try it out** executa chamadas reais neste servidor: criar e excluir simulações altera o banco da conta autenticada. A consulta da documentação e GET /health não dependem do banco.\n\n' +
      'Exemplos monetários usam parâmetros iniciais de 2026 e são ilustrativos; valores vigentes vêm de GET /api/parametros. A memória explicita as hipóteses e limites do simulador.',
  },
  servers: [{ url: '/', description: 'Mesmo servidor e porta usados para abrir esta documentação' }],
  security: [{ bearerAuth: [] }],
  tags: [
    { name: 'Disponibilidade' }, { name: 'Autenticação' }, { name: 'Catálogo' },
    { name: 'Simulações' }, { name: 'E-mail' }, { name: 'Legado', description: 'Compatibilidade com clientes antigos. Para o cálculo completo e novos clientes, use /api/simulacoes.' },
  ],
  paths: {
    '/': { get: { ...publico, tags: ['Disponibilidade'], operationId: 'inicio', summary: 'Consultar identificação do backend', responses: { 200: resposta('Servidor disponível.', { type: 'object', properties: { status: { type: 'string' }, message: { type: 'string' } } }, { status: 'Sucesso', message: 'Backend da Calculadora NAF rodando com Express no Docker!' }) } } },
    '/health': { get: { ...publico, tags: ['Disponibilidade'], operationId: 'health', summary: 'Verificar disponibilidade do Express', description: 'Não consulta o banco nem valida autenticação.', responses: { 200: resposta('Servidor disponível.', { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: ['ok'] } } }, { status: 'ok' }) } } },
    '/auth/register': { post: {
      ...publico, tags: ['Autenticação'], operationId: 'cadastrar', summary: 'Cadastrar uma conta',
      requestBody: corpo(ref('Cadastro'), { conta: { value: { name: 'Pessoa Exemplo', email: 'pessoa@example.com', password: 'senha-exemplo-123' } } }),
      responses: {
        ...jsonInvalido,
        201: resposta('Usuário criado; a senha nunca é retornada.', { type: 'object', required: ['message', 'user'], properties: { message: { type: 'string' }, user: ref('UsuarioCadastrado') } }),
        400: erro('Campos obrigatórios ausentes, email já cadastrado ou JSON malformado.', 'Este e-mail já está cadastrado.'),
        500: erro('Falha ao cadastrar.', 'Erro interno do servidor ao criar usuário.'),
      },
    } },
    '/auth/login': { post: {
      ...publico, tags: ['Autenticação'], operationId: 'login', summary: 'Entrar e obter um JWT',
      requestBody: corpo(ref('Login'), { conta: { value: { email: 'pessoa@example.com', password: 'senha-exemplo-123' } } }),
      responses: {
        ...jsonInvalido,
        200: resposta('Login realizado. Copie token para Authorize; validade de 1 dia.', { type: 'object', required: ['message', 'token', 'user'], properties: { message: { type: 'string' }, token: { type: 'string', description: 'JWT real emitido para esta conta.' }, user: ref('Usuario') } }),
        401: erro('Email desconhecido ou senha incorreta.', 'Credenciais inválidas.'),
        500: erro('Falha ao autenticar.', 'Erro interno do servidor ao realizar login.'),
      },
    } },
    '/auth/me': { get: {
      tags: ['Autenticação'], operationId: 'perfil', summary: 'Consultar o perfil autenticado',
      responses: { ...autenticacao, 200: resposta('Perfil da conta do JWT.', { type: 'object', properties: { message: { type: 'string' }, user: ref('Usuario') } }), 500: erro('Falha ao consultar perfil.', 'Erro interno do servidor ao consultar usuário.') },
    } },
    '/api/profissoes': { get: {
      ...publico, tags: ['Catálogo'], operationId: 'profissoes', summary: 'Listar profissões disponíveis e uso do Fator R',
      description: 'Retorna apenas profissões ativas, ordenadas por ordem de exibição e código. Catálogo vazio retorna [].',
      responses: {
        200: { ...resposta('Catálogo atualizado do banco.', { type: 'array', items: ref('Profissao') }, [{ codigo: 'psicologo', nome: 'Psicólogo(a)', utilizaFatorR: true, permiteComparativo: true, anexo: 'III' }]), headers: cachePublico },
        503: erro('Catálogo indisponível.', 'Não foi possível carregar as profissões. Tente novamente.'),
      },
    } },
    '/api/parametros': { get: {
      ...publico, tags: ['Catálogo'], operationId: 'parametros', summary: 'Consultar parâmetros de PF e PJ por ano',
      description: 'Faixas, alíquotas, redutor, previdência e CBS/IBS vêm do banco. Não existe tabela de reserva no código. Parâmetros de previdência/consumo podem faltar em cadastros antigos; a simulação completa os exige.',
      parameters: [{ name: 'ano', in: 'query', required: true, description: 'Ano de quatro dígitos. Não aceita múltiplos valores.', schema: { type: 'integer', minimum: 1900, maximum: 9999 }, example: 2026 }],
      responses: {
        200: { ...resposta('Parâmetros e data da última atualização.', ref('Parametros'), parametros), headers: cachePublico },
        400: erro('Ano ausente ou inválido.', 'Informe um ano válido com quatro dígitos, por exemplo: ?ano=2026.'),
        404: erro('Ano não cadastrado.', 'Não há parâmetros tributários cadastrados para 2025.'),
        503: erro('Banco indisponível ou parâmetros inconsistentes.', 'Não foi possível consultar os parâmetros tributários.'),
      },
    } },
    '/api/simulacoes': {
      post: {
        tags: ['Simulações'], operationId: 'criarSimulacao', summary: 'Calcular PF/PJ e salvar uma simulação',
        description: 'Executa o cálculo completo no servidor, incluindo Fator R quando aplicável, redutor mensal do IRPF, previdência e CBS/IBS. Profissões com Fator R exigem renda positiva e folha informada. Os limites e a quantidade de meses vêm dos parâmetros. O usuário vem do JWT; userId, resultados e memória enviados pelo cliente são ignorados.\n\nO histórico real usa apenas os meses anteriores; pró-labore/folha atuais continuam sendo informados nos campos principais. O resultado é persistido antes da resposta 201.',
        requestBody: corpo(ref('NovaSimulacao'), {
          previsao: { summary: 'Psicólogo com Fator R — previsão mensal', value: exemploEntrada },
          semFatorR: { summary: 'Advogado — sem Fator R', value: { profissao: 'advogado', ano: 2026, rendaMensal: 10000, custosMensais: 1000, proLabore: 2800 } },
          historico: { summary: 'Fator R com 12 meses anteriores (parâmetros iniciais)', value: { ...exemploEntrada, modoFatorR: 'historico', historico: Array.from({ length: 12 }, () => ({ receita: 20000, folha: 6000 })) } },
        }),
        responses: {
          ...autenticacao, ...jsonInvalido,
          201: { ...resposta('Simulação criada. Exemplo de 2026 com os pontos do gráfico abreviados.', ref('ResultadoSimulacao'), simulacao), headers: { ...cachePrivado, Location: { description: 'URL da simulação criada.', schema: { type: 'string', example: '/api/simulacoes/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' } } } },
          400: erro('Entrada inválida, profissão desconhecida, limite excedido, histórico incompatível ou JSON malformado.', 'Informe a folha mensal/pró-labore para a profissão selecionada. Use 0 se não houver folha.'),
          404: erro('Ano não cadastrado.', 'Não há parâmetros tributários cadastrados para 2025.'),
        },
      },
      get: {
        tags: ['Simulações'], operationId: 'listarSimulacoes', summary: 'Listar o histórico da conta',
        description: 'Retorna as simulações do usuário do JWT. Ordem: createdAt e id decrescentes. Não expõe userId. Filtros opcionais: profissao, de e ate (AAAA-MM-DD); paginação opcional com pagina e limite (máx. 100). O total filtrado vai no cabeçalho X-Total-Count. Registros antigos podem ter ano e memória nulos; não são recalculados.',
        parameters: [
          { name: 'profissao', in: 'query', schema: { type: 'string' }, example: 'psicologo' },
          { name: 'de', in: 'query', schema: { type: 'string', format: 'date' }, example: '2026-01-01' },
          { name: 'ate', in: 'query', schema: { type: 'string', format: 'date' }, example: '2026-12-31' },
          { name: 'pagina', in: 'query', schema: { type: 'integer', minimum: 1 }, example: 1 },
          { name: 'limite', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 }, example: 20 },
        ],
        responses: { ...autenticacao, 400: erro('Filtro ou paginação inválidos.', 'O limite deve ser um número inteiro entre 1 e 100.'), 200: { ...resposta('Array de simulações; [] se vazio.', { type: 'array', items: ref('Simulacao') }), headers: { ...cachePrivado, 'X-Total-Count': { schema: { type: 'integer' }, description: 'Total de registros após os filtros.' } } } },
      },
    },
    '/api/simulacoes/{id}': {
      parameters: [id],
      get: { tags: ['Simulações'], operationId: 'consultarSimulacao', summary: 'Consultar uma simulação salva', responses: { ...errosHistorico, 200: { ...resposta('Registro com a memória original.', ref('Simulacao')), headers: cachePrivado } } },
      delete: { tags: ['Simulações'], operationId: 'excluirSimulacao', summary: 'Excluir permanentemente uma simulação da conta', description: 'Apenas registros da conta autenticada podem ser removidos. Não existe restauração por esta API.', responses: { ...errosHistorico, 204: { description: 'Simulação excluída; resposta sem corpo.', headers: cachePrivado } } },
    },
    '/api/simulacoes/{id}/email': { post: {
      parameters: [id], tags: ['E-mail'], operationId: 'enviarComparativoEmail',
      summary: 'Enviar o comparativo salvo por e-mail',
      description: 'Envia PF, PJ, melhor opção e economia da simulação da própria conta para o e-mail informado. Requer SMTP configurado (SMTP_HOST etc.); sem SMTP, responde 202 em modo simulado.',
      requestBody: corpo(ref('EnvioEmail'), { destino: { value: { email: 'pessoa@example.com' } } }),
      responses: { ...errosHistorico, ...jsonInvalido,
        200: resposta('E-mail enviado via SMTP.', ref('ResultadoEnvio'), { message: 'Comparativo enviado para o e-mail informado.', enviado: true, modo: 'smtp' }),
        202: resposta('SMTP não configurado: envio simulado registrado no log.', ref('ResultadoEnvio'), { message: 'Envio registrado em modo simulado (SMTP não configurado no servidor).', enviado: false, modo: 'simulado' }),
        503: erro('Falha no SMTP.', 'Não foi possível enviar o e-mail. Tente novamente em instantes.'),
      },
    } },
    '/api/contato': { post: {
      ...publico, tags: ['E-mail'], operationId: 'contatoNaf', summary: 'Enviar mensagem de contato ao NAF',
      description: 'Encaminha nome, e-mail e mensagem para NAF_EMAIL, com replyTo do remetente. Sem SMTP, responde 202 em modo simulado.',
      requestBody: corpo(ref('ContatoNaf'), { contato: { value: { nome: 'Pessoa Exemplo', email: 'pessoa@example.com', mensagem: 'Gostaria de agendar um atendimento.' } } }),
      responses: { ...jsonInvalido,
        200: resposta('Mensagem enviada ao NAF.', ref('ResultadoEnvio'), { message: 'Mensagem enviada ao NAF.', enviado: true, modo: 'smtp' }),
        202: resposta('SMTP não configurado: envio simulado.', ref('ResultadoEnvio'), { message: 'Mensagem registrada em modo simulado (SMTP não configurado no servidor).', enviado: false, modo: 'simulado' }),
      },
    } },
    '/calculos': { post: {
      tags: ['Legado'], deprecated: true, operationId: 'criarCalculoLegado', summary: 'Criar cálculo pelo contrato antigo',
      description: 'Modelo anterior; não equivale ao cálculo completo de /api/simulacoes. custos é opcional (0); ano omitido usa o ano UTC atual. A resposta antiga inclui userId. Mantido para compatibilidade.',
      requestBody: corpo(ref('EntradaLegada'), { exemplo: { value: { tipoProfissao: 'advogado', faturamento: 10000, custos: 1000, ano: 2026 } } }),
      responses: { ...autenticacao, ...jsonInvalido,
        201: resposta('Cálculo legado salvo.', { type: 'object', properties: { message: { type: 'string' }, calculo: ref('CalculoLegado'), memoria: ref('MemoriaSalva'), pontoEquilibrio: { type: 'object', nullable: true, properties: schemas.PontoEquilibrio.properties } } }),
        404: erro('Ano não cadastrado.', 'Não há parâmetros tributários cadastrados para 2025.'),
        500: erro('Falha no processamento ou persistência.', 'Erro interno do servidor ao processar o cálculo tributário.'),
      },
    } },
    '/calculos/historico': { get: {
      tags: ['Legado'], deprecated: true, operationId: 'historicoLegado', summary: 'Listar histórico pelo contrato antigo',
      description: 'Registros da conta, por createdAt decrescente. Inclui userId, diferentemente de /api/simulacoes.',
      responses: { ...autenticacao, 200: resposta('Histórico legado.', { type: 'array', items: ref('CalculoLegado') }), 500: erro('Falha ao consultar.', 'Erro interno ao buscar o histórico de cálculos.') },
    } },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Obtenha o token em POST /auth/login. Cole somente o token em Authorize.' } },
    schemas,
  },
};
