const profissaoService = require('../services/profissaoService');

async function listar(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.status(200).json(await profissaoService.listar());
  } catch (error) {
    console.error('Erro ao consultar profissões:', error);
    return res.status(503).json({ error: 'Não foi possível carregar as profissões. Tente novamente.' });
  }
}

module.exports = { listar };
