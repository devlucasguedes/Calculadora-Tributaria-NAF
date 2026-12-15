// Tratamento padronizado de erros da API (parte de validação/erros/documentação).
// TODA resposta de erro segue o mesmo formato: { "error": "mensagem descritiva" }.

// Rota inexistente: 404 no formato padrão (antes o Express devolvia HTML).
function rotaNaoEncontrada(req, res) {
  return res.status(404).json({ error: `Rota não encontrada: ${req.method} ${req.path}.` });
}

// Middleware único de erros: JSON malformado (400), corpo grande demais (413),
// erros com status conhecido e, para o imprevisto, 500 sem vazar detalhes internos.
// eslint-disable-next-line no-unused-vars
function tratarErros(error, req, res, next) {
  if (res.headersSent) return;
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Envie um objeto JSON válido.' });
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'O corpo da requisição excede o tamanho permitido.' });
  }
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600
    ? error.status : 500;
  if (status >= 500) console.error('Erro interno não tratado:', error);
  return res.status(status).json({
    error: status >= 500 ? 'Erro interno do servidor. Tente novamente.' : error.message,
  });
}

module.exports = { rotaNaoEncontrada, tratarErros };
