const historico = require('../services/historicoService');

const executar = operacao => async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    await operacao(req, res);
  } catch (error) {
    if (error instanceof historico.HistoricoError) return res.status(error.status).json({ error: error.message });
    console.error('Falha no histórico de simulações:', error);
    return res.status(503).json({ error: 'Não foi possível acessar as simulações. Tente novamente.' });
  }
};

module.exports = {
  listar: executar(async (req, res) => res.json(await historico.listar(req.userId))),
  consultar: executar(async (req, res) => res.json(await historico.consultar(req.userId, req.params.id))),
  excluir: executar(async (req, res) => {
    await historico.excluir(req.userId, req.params.id);
    return res.status(204).end();
  }),
};
