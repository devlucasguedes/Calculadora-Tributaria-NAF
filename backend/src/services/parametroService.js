const prisma = require('../config/prisma');

class ConsultaError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function lerAno(valor) {
  if (!['string', 'number'].includes(typeof valor) || !/^\d{4}$/.test(String(valor)) || Number(valor) < 1900) {
    throw new ConsultaError('ANO_INVALIDO', 'Informe um ano válido com quatro dígitos, por exemplo: ?ano=2026.');
  }
  return Number(valor);
}

function validarDados(dados) {
  const numero = (valor, minimo = 0, maximo = Number.MAX_SAFE_INTEGER) =>
    typeof valor === 'number' && Number.isFinite(valor) && valor >= minimo && valor <= maximo;
  const faixas = (lista, semTeto = false) => Array.isArray(lista) && lista.length > 0 && lista.every((faixa, i) =>
    numero(faixa.aliquota, 0, 1) && numero(faixa.parcelaDeduzir) &&
    (semTeto && i === lista.length - 1 ? faixa.ate === null : numero(faixa.ate, 0.01)) &&
    (i === 0 || faixa.ate === null || faixa.ate > lista[i - 1].ate));
  const { pf, pj } = dados ?? {};
  const r = pf?.reducaoMensal;
  if (!numero(dados?.limiteRendaMensal, 0.01) ||
      !faixas(pf?.faixas, true) || !numero(pf?.descontoSimplificadoMensal) ||
      !numero(pf?.deducaoDependente) || !numero(r?.isencaoAte) || !numero(r?.reducaoMaxima) ||
      !numero(r?.parcialAte, r?.isencaoAte) || !numero(r?.parcela) || !numero(r?.coeficiente, 0, 1) ||
      !numero(pj?.salarioMinimo, 0.01) || !numero(pj?.aliquotaInss, 0, 1) ||
      !numero(pj?.percentualProLabore, 0.00000001, 1) || !numero(pj?.fatorR?.limite, 0.00000001, 1) ||
      !numero(pj?.fatorR?.folhaZero, 0, 1) || !Number.isInteger(pj?.mesesHistorico) ||
      !numero(pj?.mesesHistorico, 1, 120) || !numero(pj?.limiteReceita12Meses, 0.01) ||
      !['III', 'IV', 'V'].every(anexo => faixas(pj?.anexos?.[anexo]) && pj.anexos[anexo].at(-1).ate >= pj.limiteReceita12Meses) ||
      dados.limiteRendaMensal * pj.mesesHistorico > pj.limiteReceita12Meses) {
    throw new ConsultaError('DADOS_INVALIDOS', 'Os parâmetros desse ano estão incompletos ou inválidos. Contate a equipe responsável.');
  }
  return dados;
}

async function consultar(valor) {
  const ano = lerAno(valor);
  let registro;
  try {
    registro = await prisma.parametrosTributarios.findUnique({ where: { ano } });
  } catch {
    throw new ConsultaError('INDISPONIVEL', 'Não foi possível consultar os parâmetros tributários. Tente novamente.');
  }
  if (!registro) throw new ConsultaError('NAO_ENCONTRADO', `Não há parâmetros tributários cadastrados para ${ano}.`);
  return { ...validarDados(registro.dados), ano, atualizadoEm: registro.atualizadoEm };
}

module.exports = { ConsultaError, lerAno, validarDados, consultar };
