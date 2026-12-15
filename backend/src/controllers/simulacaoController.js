const historico = require('../services/historicoService');
const simulacoes = require('../services/simulacaoService');
const { ConsultaError } = require('../services/parametroService');

const executar = operacao => async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    await operacao(req, res);
  } catch (error) {
    if (error instanceof ConsultaError) {
      const status = { ANO_INVALIDO: 400, ENTRADA_INVALIDA: 400, NAO_ENCONTRADO: 404, DADOS_INVALIDOS: 503, INDISPONIVEL: 503 };
      return res.status(status[error.code]).json({ error: error.message });
    }
    if (error instanceof historico.HistoricoError) return res.status(error.status).json({ error: error.message });
    console.error('Falha no histórico de simulações:', error);
    return res.status(503).json({ error: 'Não foi possível acessar as simulações. Tente novamente.' });
  }
};

module.exports = {
  criar: executar(async (req, res) => {
    const resultado = await simulacoes.criar(req.userId, req.body);
    return res.status(201).location(`/api/simulacoes/${resultado.simulacao.id}`).json(resultado);
  }),
  listar: executar(async (req, res) => {
    const { registros, total } = await historico.listar(req.userId, req.query);
    res.set('X-Total-Count', String(total));
    return res.json(registros);
  }),
  consultar: executar(async (req, res) => res.json(await historico.consultar(req.userId, req.params.id))),
  excluir: executar(async (req, res) => {
    await historico.excluir(req.userId, req.params.id);
    return res.status(204).end();
  }),
};
