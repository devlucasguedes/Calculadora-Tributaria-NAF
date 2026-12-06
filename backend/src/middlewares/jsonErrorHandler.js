module.exports = (error, req, res, next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Envie um objeto JSON válido.' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'O corpo da requisição excede o tamanho permitido.' });
  return next(error);
};
