module.exports = (req, res) => {
  return res.status(404).json({
    error: `Recurso não encontrado: ${req.method} ${req.originalUrl}`
  });
};