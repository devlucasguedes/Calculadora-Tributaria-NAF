const prisma = require('../config/prisma');
const { consultar, ConsultaError } = require('./parametroService');
const { calcularTributos, gerarPontoEquilibrio } = require('./tributacao');

async function simular(entrada = {}) {
  const { tipoProfissao, faturamento, custos = 0, ano = new Date().getUTCFullYear() } = entrada;
  const valor = numero => ['number', 'string'].includes(typeof numero) && String(numero).trim() !== '' && Number.isFinite(Number(numero));
  if (typeof tipoProfissao !== 'string' || !tipoProfissao.trim() || !valor(faturamento) || !valor(custos)) {
    throw new ConsultaError('ENTRADA_INVALIDA', 'Informe profissão, faturamento e custos válidos.');
  }
  const parametros = await consultar(ano);
  const rendaNum = Number(faturamento), custosNum = Number(custos);
  if (rendaNum < 0 || rendaNum > parametros.limiteRendaMensal || custosNum < 0) {
    throw new ConsultaError('ENTRADA_INVALIDA', 'Renda ou custos fora dos limites da simulação para o ano informado.');
  }
  let profissao;
  try {
    profissao = await prisma.profissao.findFirst({ where: { codigo: tipoProfissao.toLowerCase(), ativo: true } });
  } catch {
    throw new ConsultaError('INDISPONIVEL', 'Não foi possível consultar a profissão. Tente novamente.');
  }
  if (!profissao) throw new ConsultaError('ENTRADA_INVALIDA', 'Profissão não disponível no catálogo.');
  const { memoria, ...tributos } = calcularTributos(rendaNum, custosNum, profissao, parametros);
  return {
    dados: { tipoProfissao: profissao.codigo, faturamento: rendaNum, custos: custosNum, ano: parametros.ano, ...tributos, memoria },
    pontoEquilibrio: gerarPontoEquilibrio(rendaNum, custosNum, profissao, parametros)
  };
}

module.exports = { simular };
