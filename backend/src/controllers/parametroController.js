const { consultar, ConsultaError } = require('../services/parametroService');
const statusPorCodigo = { ANO_INVALIDO: 400, NAO_ENCONTRADO: 404, DADOS_INVALIDOS: 503, INDISPONIVEL: 503 };

async function consultarAno(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json(await consultar(req.query.ano));
  } catch (error) {
    if (error instanceof ConsultaError) return res.status(statusPorCodigo[error.code]).json({ error: error.message });
    console.error('Erro ao consultar parâmetros:', error);
    return res.status(503).json({ error: 'Não foi possível consultar os parâmetros tributários.' });
  }
}

module.exports = { consultarAno };
