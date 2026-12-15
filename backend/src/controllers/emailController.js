const historico = require('../services/historicoService');
const emailService = require('../services/emailService');

function responderErro(res, error, contexto) {
  if (error instanceof emailService.EmailError) return res.status(error.status).json({ error: error.message });
  if (error instanceof historico.HistoricoError) return res.status(error.status).json({ error: error.message });
  console.error(contexto, error);
  return res.status(503).json({ error: 'Não foi possível concluir o envio. Tente novamente.' });
}

module.exports = {
  // POST /api/simulacoes/:id/email { email } — autenticado, só da própria conta.
  enviarComparativo: async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    try {
      const simulacao = await historico.consultar(req.userId, req.params.id);
      const resultado = await emailService.enviarComparativo(simulacao, req.body?.email);
      return res.status(resultado.enviado ? 200 : 202).json({
        message: resultado.enviado
          ? 'Comparativo enviado para o e-mail informado.'
          : 'Envio registrado em modo simulado (SMTP não configurado no servidor).',
        ...resultado,
      });
    } catch (error) {
      return responderErro(res, error, 'Falha ao enviar comparativo por e-mail:');
    }
  },
  // POST /api/contato { nome, email, mensagem } — público, vai para o NAF.
  enviarContato: async (req, res) => {
    try {
      const resultado = await emailService.enviarContato(req.body || {});
      return res.status(resultado.enviado ? 200 : 202).json({
        message: resultado.enviado
          ? 'Mensagem enviada ao NAF.'
          : 'Mensagem registrada em modo simulado (SMTP não configurado no servidor).',
        ...resultado,
      });
    } catch (error) {
      return responderErro(res, error, 'Falha ao enviar contato ao NAF:');
    }
  },
};
