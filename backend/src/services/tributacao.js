// Fórmulas recebem o catálogo e os parâmetros do ano consultado no banco.
function memoriaPF(renda, custos, parametros) {
  const pf = parametros.pf;
  const deducaoAplicada = Math.max(custos, pf.descontoSimplificadoMensal);
  const base = Math.max(0, renda - deducaoAplicada);
  const faixa = pf.faixas.find(item => item.ate === null || base <= item.ate);
  const impostoTabela = Math.max(0, base * faixa.aliquota - faixa.parcelaDeduzir);
  const r = pf.reducaoMensal;
  const reducaoDisponivel = renda <= r.isencaoAte ? r.reducaoMaxima
    : renda <= r.parcialAte ? Math.max(0, r.parcela - r.coeficiente * renda) : 0;
  const reducao = Math.min(impostoTabela, reducaoDisponivel);
  return { base, aliquota: faixa.aliquota, parcelaDedutivel: faixa.parcelaDeduzir,
    deducaoAplicada, impostoTabela, reducao, imposto: Math.max(0, impostoTabela - reducao),
    saldoAntesReducao: impostoTabela - reducaoDisponivel };
}

function calcularTributos(renda, custos, profissao, parametros, opcoes = {}) {
  const pf = memoriaPF(renda, custos, parametros);
  const pj = parametros.pj;
  const salarioBase = opcoes.proLabore ?? Math.max(renda * pj.percentualProLabore, pj.salarioMinimo);
  const folhaBase = opcoes.folhaPagamento ?? salarioBase;
  const atingeFatorR = folhaBase === 0 ? pj.fatorR.folhaZero >= pj.fatorR.limite : folhaBase >= renda * pj.fatorR.limite - 1e-9;
  const anexo = opcoes.fatorR?.anexo ?? (profissao.utilizaFatorR
    ? (atingeFatorR ? 'III' : 'V') : profissao.anexo);
  const receita12Meses = renda * pj.mesesHistorico;
  const faixa = pj.anexos[anexo].find(item => receita12Meses <= item.ate);
  const aliquota = receita12Meses > 0
    ? Math.max(0, (receita12Meses * faixa.aliquota - faixa.parcelaDeduzir) / receita12Meses) : faixa.aliquota;
  const simples = opcoes.fatorR?.simples ?? renda * aliquota;
  const inss = salarioBase * pj.aliquotaInss;
  const impostoPJ = simples + inss;
  return {
    impostoPF: pf.imposto, impostoPJ,
    economiaMensal: Math.abs(impostoPJ - pf.imposto),
    melhorOpcao: impostoPJ < pf.imposto ? 'Pessoa Jurídica (PJ)' : 'Pessoa Física (PF)',
    memoria: {
      ano: parametros.ano,
      comparativo: { equivalente: Math.abs(impostoPJ - pf.imposto) < 0.005,
        economiaMensal: Math.abs(impostoPJ - pf.imposto),
        siglaVencedora: impostoPJ < pf.imposto ? 'PJ' : 'PF',
        melhorOpcao: impostoPJ < pf.imposto ? 'Pessoa Jurídica (PJ)' : 'Pessoa Física (PF)' },
      pf,
      pj: { simples, aliquota: opcoes.fatorR?.aliquotaEfetiva ?? aliquota,
        aliquotaNominal: opcoes.fatorR?.aliquotaNominal ?? faixa.aliquota,
        parcelaDeduzir: opcoes.fatorR?.parcelaDeduzir ?? faixa.parcelaDeduzir,
        salarioBase, inss, total: impostoPJ, aliquotaInss: pj.aliquotaInss,
        proLaboreInformado: opcoes.proLabore != null,
        percentualProLabore: pj.percentualProLabore, salarioMinimo: pj.salarioMinimo, anexo,
        receita12Meses: opcoes.fatorR?.receita12Meses ?? receita12Meses },
      ...(opcoes.fatorR ? { fatorR: opcoes.fatorR } : {}),
    }
  };
}

const ordenar = valores => [...new Set(valores)].sort((a, b) => a - b);
function raizesLineares(funcao, quebras) {
  const raizes = [];
  for (let i = 0; i < quebras.length - 1; i++) {
    const inicio = quebras[i], fim = quebras[i + 1];
    const a = inicio + (fim - inicio) / 3, b = inicio + 2 * (fim - inicio) / 3;
    const inclinacao = (funcao(b) - funcao(a)) / (b - a);
    if (Math.abs(inclinacao) < 1e-10) continue;
    const raiz = a - funcao(a) / inclinacao;
    if (raiz > inicio + 1e-7 && raiz < fim - 1e-7) raizes.push(raiz);
  }
  return raizes;
}

function gerarPontoEquilibrio(renda, custos, profissao, parametros, opcoes = {}) {
  const limite = parametros.limiteRendaMensal;
  if (!profissao.permiteComparativo || !Number.isFinite(renda) || renda < 0 || renda > limite ||
      !Number.isFinite(custos) || custos < 0) return null;
  const pj = parametros.pj;
  const deducao = Math.max(custos, parametros.pf.descontoSimplificadoMensal);
  const reducao = parametros.pf.reducaoMensal;
  const avaliar = valor => calcularTributos(valor, custos, profissao, parametros, {
    ...opcoes,
    // No histórico real, RBT e folha anteriores permanecem fixos. Na previsão,
    // a receita projetada varia e a folha mensal informada permanece constante.
    fatorR: opcoes.fatorR?.modo === 'historico'
      ? { ...opcoes.fatorR, simples: valor * opcoes.fatorR.aliquotaEfetiva } : undefined,
  });
  const quebrasIniciais = ordenar([0, limite, deducao,
    pj.salarioMinimo / pj.percentualProLabore, pj.salarioMinimo / pj.fatorR.limite,
    ...(opcoes.folhaPagamento != null ? [opcoes.folhaPagamento / pj.fatorR.limite] : []),
    reducao.isencaoAte, reducao.parcialAte,
    ...parametros.pf.faixas.filter(f => f.ate !== null).map(f => f.ate + deducao),
    ...Object.values(pj.anexos).flatMap(faixas => faixas.flatMap(f => [
      f.ate / pj.mesesHistorico,
      f.aliquota > 0 ? f.parcelaDeduzir / (f.aliquota * pj.mesesHistorico) : 0
    ]))
  ].filter(valor => valor >= 0 && valor <= limite));
  // O limite da redução pelo imposto apurado cria mais uma quebra na curva PF.
  const quebras = ordenar([...quebrasIniciais,
    ...raizesLineares(valor => memoriaPF(valor, custos, parametros).saldoAntesReducao, quebrasIniciais)]);
  const diferenca = valor => {
    const { impostoPF, impostoPJ } = avaliar(valor);
    return impostoPF - impostoPJ;
  };
  const pontosEquilibrio = ordenar([
    ...quebras.filter(valor => Math.abs(diferenca(valor)) < 1e-7),
    ...raizesLineares(diferenca, quebras)
  ]);
  const intervalos = ordenar([...quebras, ...pontosEquilibrio]);
  const faixasPJ = [];
  for (let i = 0; i < intervalos.length - 1; i++) {
    const de = intervalos[i], ate = intervalos[i + 1];
    if (diferenca((de + ate) / 2) <= 0) continue;
    const anterior = faixasPJ.at(-1);
    if (anterior && anterior.ate === de) anterior.ate = ate;
    else faixasPJ.push({ de, ate });
  }
  const amostras = ordenar([
    ...Array.from({ length: 61 }, (_, indice) => indice * limite / 60),
    ...quebras, ...pontosEquilibrio, renda
  ]);
  return {
    ano: parametros.ano, rendaSimulada: renda, custosFixos: custos, profissao: profissao.codigo,
    folhaFixa: opcoes.folhaPagamento ?? null,
    rendaMinima: 0, rendaMaxima: limite, pontosEquilibrio, faixasPJ,
    pontos: amostras.map(valor => {
      const { impostoPF, impostoPJ, economiaMensal, melhorOpcao } = avaliar(valor);
      return { renda: valor, impostoPF, impostoPJ, economiaMensal, melhorOpcao,
        equivalente: Math.abs(impostoPF - impostoPJ) < 0.005 };
    })
  };
}

module.exports = { calcularTributos, gerarPontoEquilibrio, memoriaPF };
