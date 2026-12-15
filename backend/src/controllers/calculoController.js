const prisma = require('../config/prisma');
const { simular } = require('../services/simulacaoService');
const { ConsultaError } = require('../services/parametroService');

const calculoController = {
  create: async (req, res) => {
    try {
      const userId = req.userId;
      const { dados, pontoEquilibrio } = await simular(req.body);

      const novoCalculo = await prisma.simulacao.create({
        data: { userId, ...dados }
      });

      return res.status(201).json({
        message: "Cálculo simulado e salvo com sucesso!",
        calculo: novoCalculo,
        memoria: novoCalculo.memoria,
        pontoEquilibrio
      });

    } catch (error) {
      if (error instanceof ConsultaError) {
        const status = { ANO_INVALIDO: 400, ENTRADA_INVALIDA: 400, NAO_ENCONTRADO: 404, DADOS_INVALIDOS: 503, INDISPONIVEL: 503 };
        return res.status(status[error.code]).json({ error: error.message });
      }
      console.error("Erro ao processar cálculo:", error);
      return res.status(500).json({ error: "Erro interno do servidor ao processar o cálculo tributário." });
    }
  },

  history: async (req, res) => {
    try {
      const userId = req.userId;

      const historico = await prisma.simulacao.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' }
      });

      return res.status(200).json(historico);
    } catch (error) {
      console.error("Erro ao buscar histórico:", error);
      return res.status(500).json({ error: "Erro interno ao buscar o histórico de cálculos." });
    }
  }
};

module.exports = calculoController;
