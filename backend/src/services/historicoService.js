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

// Filtros opcionais do histórico: ?profissao=psicologo&de=2026-01-01&ate=2026-12-31
// Paginação opcional: ?pagina=1&limite=20 (limite máximo 100). Sem parâmetros,
// o comportamento original é mantido (lista completa, ordem decrescente).
function lerFiltros(query = {}) {
  const where = {};
  if (query.profissao != null) {
    if (typeof query.profissao !== 'string' || !/^[a-z0-9_-]{1,60}$/i.test(query.profissao.trim())) {
      throw new HistoricoError(400, 'Filtro de profissão inválido.');
    }
    where.tipoProfissao = query.profissao.trim().toLowerCase();
  }
  const data = (valor, campo) => {
    const d = new Date(valor);
    if (typeof valor !== 'string' || Number.isNaN(d.getTime())) {
      throw new HistoricoError(400, `Filtro de data inválido: ${campo}. Use o formato AAAA-MM-DD.`);
    }
    return d;
  };
  if (query.de != null || query.ate != null) {
    where.createdAt = {};
    if (query.de != null) where.createdAt.gte = data(query.de, 'de');
    if (query.ate != null) {
      const ate = data(query.ate, 'ate');
      ate.setUTCHours(23, 59, 59, 999); // inclui o dia final inteiro
      where.createdAt.lte = ate;
    }
    if (where.createdAt.gte && where.createdAt.lte && where.createdAt.gte > where.createdAt.lte) {
      throw new HistoricoError(400, 'O período informado é inválido: a data inicial é posterior à final.');
    }
  }
  let skip, take;
  if (query.pagina != null || query.limite != null) {
    const pagina = query.pagina == null ? 1 : Number(query.pagina);
    const limite = query.limite == null ? 20 : Number(query.limite);
    if (!Number.isInteger(pagina) || pagina < 1) throw new HistoricoError(400, 'A página deve ser um número inteiro a partir de 1.');
    if (!Number.isInteger(limite) || limite < 1 || limite > 100) throw new HistoricoError(400, 'O limite deve ser um número inteiro entre 1 e 100.');
    skip = (pagina - 1) * limite;
    take = limite;
  }
  return { where, skip, take };
}

async function listar(userId, query) {
  const { where, skip, take } = lerFiltros(query);
  const filtro = { userId, ...where };
  const [total, registros] = await Promise.all([
    prisma.simulacao.count({ where: filtro }),
    prisma.simulacao.findMany({
      where: filtro, select: camposPublicos,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(skip != null ? { skip, take } : {}),
    }),
  ]);
  return { registros, total };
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

module.exports = { HistoricoError, listar, consultar, excluir, lerFiltros };
