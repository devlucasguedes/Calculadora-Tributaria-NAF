const prisma = require('../config/prisma');
const { consultar, ConsultaError } = require('./parametroService');
const { calcularTributos, gerarPontoEquilibrio } = require('./tributacao');
const { calcularFatorR, preverFatorR } = require('./fatorR');
const { calcularCompleto, gerarGraficoCompleto, validarParametrosCompletos } = require('./calculoCompleto');

async function simular(entrada = {}) {
  const { tipoProfissao, faturamento, custos = 0, ano = new Date().getUTCFullYear() } = entrada;
  const valor = numero => ['number', 'string'].includes(typeof numero) && String(numero).trim() !== '' && Number.isFinite(Number(numero));
  if (typeof tipoProfissao !== 'string' || !tipoProfissao.trim() || !valor(faturamento) || !valor(custos)) {
    throw new ConsultaError('ENTRADA_INVALIDA', 'Informe profissão, faturamento e custos válidos.');
  }
  const parametros = await consultar(ano);
  const rendaNum = Number(faturamento), custosNum = Number(custos);
  if (rendaNum <= 0 || rendaNum > parametros.limiteRendaMensal) {
    throw new ConsultaError(
      'ENTRADA_INVALIDA',
      `A renda mensal deve ser maior que zero e de até R$ ${parametros.limiteRendaMensal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`
    );
  }
  if (custosNum < 0) {
    throw new ConsultaError('ENTRADA_INVALIDA', 'Os custos mensais não podem ser negativos.');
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

function lerDinheiro(valor, campo) {
  if (!['number', 'string'].includes(typeof valor) || !/^\d+(\.\d{1,2})?$/.test(String(valor)) ||
      !Number.isSafeInteger(Math.round(Number(valor) * 100)) || Number(valor) > 1000000000) {
    throw new ConsultaError('ENTRADA_INVALIDA', `${campo}: informe um valor não negativo com até duas casas decimais.`);
  }
  return Number(valor);
}

async function criar(userId, entrada) {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada) || typeof entrada.profissao !== 'string') {
    throw new ConsultaError('ENTRADA_INVALIDA', 'Informe profissão, ano, renda e custos mensais.');
  }
  const parametros = await consultar(entrada.ano);
  try { validarParametrosCompletos(parametros); }
  catch (error) { throw new ConsultaError('DADOS_INVALIDOS', error.message); }
  const renda = lerDinheiro(entrada.rendaMensal, 'Renda mensal');
  const custos = lerDinheiro(entrada.custosMensais, 'Custos mensais');
  if (renda <= 0 || renda > parametros.limiteRendaMensal) {
    throw new ConsultaError(
      'ENTRADA_INVALIDA',
      `A renda mensal deve ser maior que zero e de até R$ ${parametros.limiteRendaMensal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`
    );
  }
  let profissao;
  try {
    profissao = await prisma.profissao.findFirst({ where: { codigo: entrada.profissao.trim().toLowerCase(), ativo: true } });
  } catch {
    throw new ConsultaError('INDISPONIVEL', 'Não foi possível consultar a profissão. Tente novamente.');
  }
  if (!profissao) throw new ConsultaError('ENTRADA_INVALIDA', 'Profissão não disponível no catálogo.');

  const folhaPagamento = entrada.folhaPagamento == null ? undefined : lerDinheiro(entrada.folhaPagamento, 'Folha mensal');
  const proLabore = entrada.proLabore == null ? folhaPagamento : lerDinheiro(entrada.proLabore, 'Pró-labore mensal');
  if (folhaPagamento != null && proLabore > folhaPagamento) throw new ConsultaError('ENTRADA_INVALIDA', 'O pró-labore não pode exceder a folha total informada.');
  if (profissao.anexo === 'IV' && folhaPagamento != null && proLabore !== folhaPagamento) {
    throw new ConsultaError('ENTRADA_INVALIDA', 'O cenário do Anexo IV contempla somente o titular, sem empregados. Informe a folha igual ao pró-labore.');
  }
  const cumpreObrigacoesAcessorias = entrada.cumpreObrigacoesAcessorias ?? true;
  if (typeof cumpreObrigacoesAcessorias !== 'boolean') throw new ConsultaError('ENTRADA_INVALIDA', 'A condição das obrigações acessórias deve ser verdadeira ou falsa.');
  const modoFatorR = entrada.modoFatorR ?? 'previsao';
  if (!['previsao', 'historico'].includes(modoFatorR)) throw new ConsultaError('ENTRADA_INVALIDA', 'Modo de Fator R inválido.');
  if (modoFatorR === 'previsao' && entrada.historico != null) throw new ConsultaError('ENTRADA_INVALIDA', 'Use o modo histórico para informar os meses anteriores.');
  let fatorR, historico;
  if (profissao.utilizaFatorR) {
    if (folhaPagamento == null) throw new ConsultaError('ENTRADA_INVALIDA', 'Informe a folha mensal/pró-labore para a profissão selecionada. Use 0 se não houver folha.');
    try {
      if (modoFatorR === 'historico') {
        if (!Array.isArray(entrada.historico)) throw new Error('Informe o histórico de receitas e folhas.');
        if (entrada.historico.length !== parametros.pj.mesesHistorico) throw new Error(`Informe os ${parametros.pj.mesesHistorico} meses anteriores.`);
        historico = entrada.historico.map(mes => ({ receita: lerDinheiro(mes?.receita, 'Receita do histórico'), folha: lerDinheiro(mes?.folha, 'Folha do histórico') }));
        fatorR = { ...calcularFatorR({ faturamentoMensal: renda, historico }, parametros), modo: 'historico' };
      } else {
        fatorR = preverFatorR({ faturamentoMensal: renda, folhaMensal: folhaPagamento }, parametros);
      }
    } catch (error) {
      throw new ConsultaError('ENTRADA_INVALIDA', error.message);
    }
  } else if (modoFatorR === 'historico' || entrada.historico != null) {
    throw new ConsultaError('ENTRADA_INVALIDA', 'Esta profissão não utiliza Fator R.');
  }
  const opcoes = { proLabore, folhaPagamento, fatorR, cumpreObrigacoesAcessorias };
  const { memoria, ...tributos } = calcularCompleto(renda, custos, profissao, parametros, opcoes);
  memoria.entrada = { profissao: profissao.codigo, profissaoNome: profissao.nome, ano: parametros.ano,
    rendaMensal: renda, custosMensais: custos, folhaPagamento: folhaPagamento ?? null,
    proLabore: proLabore ?? null, cumpreObrigacoesAcessorias, modoFatorR: fatorR ? modoFatorR : null, historico: historico ?? null };
  memoria.parametrosAtualizadosEm = parametros.atualizadoEm instanceof Date ? parametros.atualizadoEm.toISOString() : parametros.atualizadoEm;
  const pontoEquilibrio = gerarGraficoCompleto(renda, custos, profissao, parametros, opcoes);
  let salvo;
  try {
    salvo = await prisma.simulacao.create({ data: {
      userId, tipoProfissao: profissao.codigo, faturamento: renda, custos, ano: parametros.ano, memoria, ...tributos,
    } });
  } catch (error) {
    console.error('Falha ao salvar simulação:', error);
    throw new ConsultaError('INDISPONIVEL', 'Não foi possível salvar a simulação. Tente novamente.');
  }
  const { userId: _userId, ...simulacao } = salvo;
  return { simulacao, memoria: salvo.memoria, pontoEquilibrio };
}

module.exports = { simular, criar };