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

function calcularTributos(renda, custos, profissao, parametros) {
  const pf = memoriaPF(renda, custos, parametros);
  const pj = parametros.pj;
  const salarioBase = Math.max(renda * pj.percentualProLabore, pj.salarioMinimo);
  const anexo = profissao.utilizaFatorR
    ? (salarioBase >= renda * pj.fatorR.limite ? 'III' : 'V') : profissao.anexo;
  const receita12Meses = renda * pj.mesesHistorico;
  const faixa = pj.anexos[anexo].find(item => receita12Meses <= item.ate);
  const aliquota = receita12Meses > 0
    ? Math.max(0, (receita12Meses * faixa.aliquota - faixa.parcelaDeduzir) / receita12Meses) : faixa.aliquota;
  const simples = renda * aliquota;
  const inss = salarioBase * pj.aliquotaInss;
  const impostoPJ = simples + inss;
  return {
    impostoPF: pf.imposto, impostoPJ,
    economiaMensal: Math.abs(impostoPJ - pf.imposto),
    melhorOpcao: impostoPJ < pf.imposto ? 'Pessoa Jurídica (PJ)' : 'Pessoa Física (PF)',
    memoria: {
      ano: parametros.ano,
      pf,
      pj: { simples, aliquota, aliquotaNominal: faixa.aliquota, parcelaDeduzir: faixa.parcelaDeduzir,
        salarioBase, inss, total: impostoPJ, aliquotaInss: pj.aliquotaInss,
        percentualProLabore: pj.percentualProLabore, salarioMinimo: pj.salarioMinimo, anexo, receita12Meses }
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

function gerarPontoEquilibrio(renda, custos, profissao, parametros) {
  const limite = parametros.limiteRendaMensal;
  if (!profissao.permiteComparativo || !Number.isFinite(renda) || renda < 0 || renda > limite ||
      !Number.isFinite(custos) || custos < 0) return null;
  const pj = parametros.pj;
  const deducao = Math.max(custos, parametros.pf.descontoSimplificadoMensal);
  const reducao = parametros.pf.reducaoMensal;
  const quebrasIniciais = ordenar([0, limite, deducao,
    pj.salarioMinimo / pj.percentualProLabore, pj.salarioMinimo / pj.fatorR.limite,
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
    const { impostoPF, impostoPJ } = calcularTributos(valor, custos, profissao, parametros);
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
    rendaMinima: 0, rendaMaxima: limite, pontosEquilibrio, faixasPJ,
    pontos: amostras.map(valor => {
      const { impostoPF, impostoPJ } = calcularTributos(valor, custos, profissao, parametros);
      return { renda: valor, impostoPF, impostoPJ };
    })
  };
}

module.exports = { calcularTributos, gerarPontoEquilibrio, memoriaPF };
