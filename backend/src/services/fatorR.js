// Regras exclusivas do servidor; os parâmetros são consultados no banco.
const ESCALA_ALIQUOTA = 100000000;
const moeda = valor => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function exigirParametros(parametros) {
  if (!parametros?.pj?.anexos || !parametros?.pf || !Number.isInteger(parametros.ano)) {
    throw new Error('Carregue os parâmetros tributários do ano antes de calcular.');
  }
  return parametros;
}

function lerCentavos(valor, campo) {
  const texto = String(valor ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    throw new Error(`${campo}: informe um valor não negativo com até duas casas decimais. Use 0 se não houver movimento.`);
  }

  const [inteiros, decimais = ""] = texto.split(".");
  const centavos = Number(inteiros) * 100 + Number(decimais.padEnd(2, "0"));
  if (!Number.isSafeInteger(centavos * 100)) {
    throw new Error(`${campo}: o valor ultrapassa o limite suportado.`);
  }
  return centavos;
}

/**
 * Receita do mês de apuração e movimento real dos 12 meses anteriores.
 * O mês de apuração não integra o histórico usado no Fator R/RBT12.
 * Não contempla início de atividade, receitas segregadas ou retenções.
 */
function calcularFatorR({ faturamentoMensal, historico }, parametros) {
  const { pj } = exigirParametros(parametros);
  const rendaCentavos = lerCentavos(faturamentoMensal, "Faturamento do mês de apuração");
  if (rendaCentavos <= 0 || rendaCentavos > Math.round(parametros.limiteRendaMensal * 100)) {
    throw new Error(`O faturamento do mês de apuração deve ser maior que zero e de até ${moeda(parametros.limiteRendaMensal)}.`);
  }
  if (!Array.isArray(historico) || historico.length !== pj.mesesHistorico) {
    throw new Error(`Informe a receita e a folha de cada um dos ${pj.mesesHistorico} meses anteriores ao mês de apuração.`);
  }

  let receita12Centavos = 0;
  let folha12Centavos = 0;
  for (const [indice, mes] of historico.entries()) {
    receita12Centavos += lerCentavos(mes?.receita, `Receita do ${indice + 1}º mês anterior`);
    folha12Centavos += lerCentavos(mes?.folha, `Folha do ${indice + 1}º mês anterior`);
    if (!Number.isSafeInteger(receita12Centavos * 100) || !Number.isSafeInteger(folha12Centavos * 100)) {
      throw new Error("Os totais dos 12 meses ultrapassam o limite suportado.");
    }
  }

  if (receita12Centavos === 0) {
    throw new Error("Esta simulação exige receita acumulada maior que zero nos 12 meses anteriores. Empresas sem receita nesse período não estão contempladas.");
  }
  if (receita12Centavos > Math.round(pj.limiteReceita12Meses * 100)) {
    throw new Error('Receita acumulada acima de ' + moeda(pj.limiteReceita12Meses) + ' exige avaliar o sublimite do ISS, não contemplado nesta simulação.');
  }
  const folhaZerada = folha12Centavos === 0;
  const fatorR = folhaZerada ? pj.fatorR.folhaZero : folha12Centavos / receita12Centavos;
  const limiar = BigInt(Math.round(pj.fatorR.limite * ESCALA_ALIQUOTA));
  const atingeLimite = folhaZerada ? fatorR >= pj.fatorR.limite
    : BigInt(folha12Centavos) * BigInt(ESCALA_ALIQUOTA) >= BigInt(receita12Centavos) * limiar;
  const anexo = atingeLimite ? 'III' : 'V';
  const indiceFaixa = pj.anexos[anexo].findIndex(faixa => receita12Centavos <= Math.round(faixa.ate * 100));
  if (indiceFaixa === -1) throw new Error('Não há faixa cadastrada para a receita informada.');
  const { aliquota, parcelaDeduzir } = pj.anexos[anexo][indiceFaixa];
  const aliquotaEscalada = Math.round(aliquota * ESCALA_ALIQUOTA);

  // Alíquota efetiva = (RBT12 × alíquota nominal − dedução) / RBT12.
  // Mantém a fração exata até arredondar o imposto mensal para centavos.
  const numeradorBruto = BigInt(receita12Centavos) * BigInt(aliquotaEscalada)
    - BigInt(Math.round(parcelaDeduzir * 100)) * BigInt(ESCALA_ALIQUOTA);
  const numerador = numeradorBruto > 0n ? numeradorBruto : 0n;
  const denominador = BigInt(receita12Centavos) * BigInt(ESCALA_ALIQUOTA);
  const impostoCentavos = (BigInt(rendaCentavos) * numerador + denominador / 2n) / denominador;

  return {
    ano: parametros.ano, limiteFatorR: pj.fatorR.limite, mesesHistorico: pj.mesesHistorico,
    receita12Meses: receita12Centavos / 100,
    folha12Meses: folha12Centavos / 100,
    fatorR,
    anexo,
    faixa: indiceFaixa + 1,
    aliquotaNominal: aliquota,
    aliquotaEfetiva: Number(numerador) / Number(denominador),
    parcelaDeduzir,
    simples: Number(impostoCentavos) / 100,
    folhaZerada,
  };
}

/**
 * Cenário hipotético: repete receita e folha mensais por 12 meses.
 * Não substitui o histórico real nem as regras de início de atividade.
 */
function preverFatorR({ faturamentoMensal, folhaMensal }, parametros) {
  const { pj } = exigirParametros(parametros);
  const rendaCentavos = lerCentavos(faturamentoMensal, "Faturamento mensal previsto");
  if (rendaCentavos <= 0 || rendaCentavos > Math.round(parametros.limiteRendaMensal * 100)) {
    throw new Error(`O faturamento mensal previsto deve ser maior que zero e de até ${moeda(parametros.limiteRendaMensal)}.`);
  }
  const folhaCentavos = lerCentavos(folhaMensal, "Folha / pró-labore mensal previsto");
  const resultado = calcularFatorR({
    faturamentoMensal,
    historico: Array.from({ length: pj.mesesHistorico }, () => ({
      receita: faturamentoMensal, folha: folhaMensal,
    })),
  }, parametros);
  return {
    ...resultado,
    modo: "previsao",
    faturamentoMensal: rendaCentavos / 100,
    folhaMensal: folhaCentavos / 100,
    // Arredonda para cima: um centavo abaixo pode manter o Fator R inferior ao limite cadastrado.
    folhaMensalReferencia: Number((BigInt(rendaCentavos) * BigInt(Math.round(pj.fatorR.limite * ESCALA_ALIQUOTA)) + BigInt(ESCALA_ALIQUOTA) - 1n) / BigInt(ESCALA_ALIQUOTA)) / 100,
  };
}

module.exports = { calcularFatorR, preverFatorR };
