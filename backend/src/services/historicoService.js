const prisma = require('../config/prisma');

class HistoricoError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const camposPublicos = {
  id: true, tipoProfissao: true, faturamento: true, custos: true,
  impostoPF: true, impostoPJ: true, melhorOpcao: true, economiaMensal: true,
  ano: true, memoria: true, createdAt: true,
};

function validarId(id) {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new HistoricoError(400, 'Identificador de simulação inválido.');
  }
}

async function listar(userId) {
  try {
    return await prisma.simulacao.findMany({
      where: { userId }, select: camposPublicos,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  } catch (error) {
    console.error('Falha ao listar simulações:', error);
    throw new HistoricoError(503, 'Não foi possível acessar as simulações. Tente novamente.');
  }
}

async function consultar(userId, id) {
  validarId(id);
  let registro;
  try {
    registro = await prisma.simulacao.findFirst({ where: { id, userId }, select: camposPublicos });
  } catch (error) {
    console.error('Falha ao consultar simulação:', error);
    throw new HistoricoError(503, 'Não foi possível acessar as simulações. Tente novamente.');
  }
  if (!registro) throw new HistoricoError(404, 'Simulação não encontrada.');
  return registro;
}

async function excluir(userId, id) {
  validarId(id);
  let resultado;
  try {
    // A propriedade do registro integra o DELETE: não há intervalo entre verificar e excluir.
    resultado = await prisma.simulacao.deleteMany({ where: { id, userId } });
  } catch (error) {
    console.error('Falha ao excluir simulação:', error);
    throw new HistoricoError(503, 'Não foi possível acessar as simulações. Tente novamente.');
  }
  if (!resultado.count) throw new HistoricoError(404, 'Simulação não encontrada.');
}

module.exports = { HistoricoError, listar, consultar, excluir };