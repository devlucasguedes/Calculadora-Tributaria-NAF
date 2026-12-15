const { ConsultaError } = require('../services/parametroService');
const { HistoricoError } = require('../services/historicoService');
const { AuthError } = require('../services/authService');

const consultaStatus = {
  ANO_INVALIDO: 400,
  ENTRADA_INVALIDA: 400,
  NAO_ENCONTRADO: 404,
  DADOS_INVALIDOS: 503,
  INDISPONIVEL: 503
};

const authStatus = {
  MISSING_FIELDS: 400,
  EMAIL_ALREADY_EXISTS: 400,
  INVALID_CREDENTIALS: 401
};

// Middleware único de tratamento de erros (formato padrão: { error: string })
module.exports = (error, req, res, _next) => {
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Envie um objeto JSON válido.' });
  }

  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'O corpo da requisição excede o tamanho permitido.' });
  }

  if (error instanceof ConsultaError && consultaStatus[error.code]) {
    return res.status(consultaStatus[error.code]).json({ error: error.message });
  }

  if (error instanceof HistoricoError && error.status) {
    return res.status(error.status).json({ error: error.message });
  }

  if (error instanceof AuthError && authStatus[error.code]) {
    return res.status(authStatus[error.code]).json({ error: error.message });
  }

  if (Number.isInteger(error?.statusCode) && error.statusCode >= 400 && error.statusCode < 500) {
    return res.status(error.statusCode).json({ error: error.message || 'Requisição inválida.' });
  }

  console.error('Erro não previsto na API:', error);
  return res.status(500).json({ error: 'Erro interno do servidor.' });
};