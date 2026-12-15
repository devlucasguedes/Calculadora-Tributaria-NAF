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
  return prisma.simulacao.findMany({
    where: { userId }, select: camposPublicos,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
}

async function consultar(userId, id) {
  validarId(id);
  const registro = await prisma.simulacao.findFirst({ where: { id, userId }, select: camposPublicos });
  if (!registro) throw new HistoricoError(404, 'Simulação não encontrada.');
  return registro;
}

async function excluir(userId, id) {
  validarId(id);
  // A propriedade do registro integra o DELETE: não há intervalo entre verificar e excluir.
  const { count } = await prisma.simulacao.deleteMany({ where: { id, userId } });
  if (!count) throw new HistoricoError(404, 'Simulação não encontrada.');
}

module.exports = { HistoricoError, listar, consultar, excluir };
