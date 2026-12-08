const { memoriaPF } = require('./tributacao');

const centavos = n => Math.round((n + Number.EPSILON) * 100) / 100;
const limitar = (n, minimo, maximo) => Math.min(maximo, Math.max(minimo, n));

function validarParametrosCompletos(p) {
  const numero = (v, max = Number.MAX_SAFE_INTEGER) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
  const v = p.previdencia, c = p.consumo;
  if (!v || !c || c.ano !== p.ano || !numero(v.piso) || v.piso <= 0 || !numero(v.teto) || v.teto < v.piso ||
      ![v.aliquotaAutonomo, v.aliquotaComplemento, v.aliquotaPatronalAnexoIV, c.cbs, c.ibs, c.reducaoPadrao].every(n => numero(n, 1)) ||
      typeof c.naoIncideSimples !== 'boolean' || typeof c.dispensaObrigacoesCumpridas !== 'boolean' ||
      !numero(c.limiteNanoempreendedorAnual) || !Number.isInteger(c.mesesAno) || c.mesesAno <= 0 ||
      !c.reducoesPorProfissao || typeof c.reducoesPorProfissao !== 'object' || Array.isArray(c.reducoesPorProfissao) ||
      !Object.values(c.reducoesPorProfissao).every(n => numero(n, 1))) {
    throw new Error('Cadastre os parâmetros completos de previdência e CBS/IBS para o ano informado.');
  }
}

function calcularConsumo(renda, profissao, p, regime, cumpreObrigacoesAcessorias = true, arredondar = centavos) {
  const c = p.consumo;
  const receitaAnualProjetada = renda * c.mesesAno;
  const naoIncideSimples = regime === 'PJ' && c.naoIncideSimples;
  const nanoempreendedor = regime === 'PF' && receitaAnualProjetada < c.limiteNanoempreendedorAnual;
  const reducaoAliquota = c.reducoesPorProfissao[profissao.codigo] ?? c.reducaoPadrao;
  const naoContribuinte = naoIncideSimples || nanoempreendedor;
  const dispensado = !naoContribuinte && c.dispensaObrigacoesCumpridas && cumpreObrigacoesAcessorias;
  const tributo = aliquotaTransicao => {
    const aliquotaAplicada = naoContribuinte ? 0 : aliquotaTransicao * (1 - reducaoAliquota);
    const valorApurado = arredondar(renda * aliquotaAplicada);
    return { aliquotaTransicao, aliquotaAplicada, base: renda, valorApurado,
      valorDispensado: dispensado ? valorApurado : 0, valorDevido: dispensado ? 0 : valorApurado };
  };
  const cbs = tributo(c.cbs), ibs = tributo(c.ibs);
  const motivo = naoIncideSimples ? 'Não incidência das alíquotas de teste no Simples Nacional (LC 214/2025, art. 348, III, c).'
    : nanoempreendedor ? 'Não contribuinte: receita anual projetada inferior ao limite do nanoempreendedor (LC 214/2025, art. 26, IV).'
      : dispensado ? 'Recolhimento dispensado em 2026, considerando obrigações acessórias cumpridas ou ainda não exigíveis (LC 214/2025, art. 348, § 1º).'
        : 'Cenário sem dispensa: débitos estimados, sem créditos, compensações ou exclusões da base.';
  return { regime, receitaAnualProjetada, reducaoAliquota, cumpreObrigacoesAcessorias,
    hipoteseReducao: 'As reduções presumem serviço típico da profissão elegível à classificação legal e profissional habilitado. Outros serviços exigem enquadramento próprio.',
    situacao: naoContribuinte ? 'nao_incidente' : dispensado ? 'dispensado' : 'devido', motivo,
    cbs, ibs, total: arredondar(cbs.valorDevido + ibs.valorDevido) };
}

function calcularCompleto(renda, custos, profissao, p, opcoes = {}, arredondar = centavos) {
  const v = p.previdencia, pj = p.pj;
  const baseInssPF = renda > 0 ? limitar(renda, v.piso, v.teto) : 0;
  const inssPF = arredondar(baseInssPF * v.aliquotaAutonomo);
  const pf = memoriaPF(renda, custos + inssPF, p);
  const irPF = arredondar(pf.imposto);
  const consumoPF = calcularConsumo(renda, profissao, p, 'PF', opcoes.cumpreObrigacoesAcessorias, arredondar);
  const totalPF = arredondar(irPF + inssPF + consumoPF.total);
  const salarioBase = opcoes.proLabore ?? (renda > 0 ? Math.max(renda * pj.percentualProLabore, v.piso) : 0);
  const folhaBase = opcoes.folhaPagamento ?? salarioBase;
  const atinge = folhaBase === 0 ? pj.fatorR.folhaZero >= pj.fatorR.limite : folhaBase >= renda * pj.fatorR.limite - 1e-9;
  const anexo = opcoes.fatorR?.anexo ?? (profissao.utilizaFatorR ? (atinge ? 'III' : 'V') : profissao.anexo);
  const receita12Meses = opcoes.fatorR?.receita12Meses ?? renda * pj.mesesHistorico;
  const faixa = pj.anexos[anexo].find(f => receita12Meses <= f.ate);
  const aliquota = opcoes.fatorR?.aliquotaEfetiva ?? (receita12Meses > 0
    ? Math.max(0, (receita12Meses * faixa.aliquota - faixa.parcelaDeduzir) / receita12Meses) : faixa.aliquota);
  const simples = arredondar(opcoes.fatorR?.simples ?? renda * aliquota);
  const baseInss = Math.min(salarioBase, v.teto);
  const inss = arredondar(baseInss * pj.aliquotaInss);
  const baseComplementoInss = salarioBase > 0 ? Math.max(0, v.piso - salarioBase) : 0;
  const complementoInss = arredondar(baseComplementoInss * v.aliquotaComplemento);
  const irProLabore = memoriaPF(salarioBase, inss + complementoInss, p);
  const irrfProLabore = arredondar(irProLabore.imposto);
  const cpp = arredondar(anexo === 'IV' ? salarioBase * v.aliquotaPatronalAnexoIV : 0);
  const consumoPJ = calcularConsumo(renda, profissao, p, 'PJ', opcoes.cumpreObrigacoesAcessorias, arredondar);
  const totalPJ = arredondar(simples + inss + complementoInss + irrfProLabore + cpp + consumoPJ.total);
  const rendaLiquidaPF = arredondar(renda - custos - totalPF), rendaLiquidaPJ = arredondar(renda - custos - totalPJ);
  const equivalente = Math.abs(totalPF - totalPJ) < 0.005;
  const melhorOpcao = equivalente ? 'Equivalentes' : totalPJ < totalPF ? 'Pessoa Jurídica (PJ)' : 'Pessoa Física (PF)';
  const economiaMensal = equivalente ? 0 : arredondar(Math.abs(totalPJ - totalPF));
  return { impostoPF: totalPF, impostoPJ: totalPJ, melhorOpcao, economiaMensal,
    memoria: {
      versao: 2, ano: p.ano,
      comparativo: { equivalente, economiaMensal, melhorOpcao, rendaLiquidaPF, rendaLiquidaPJ,
        siglaVencedora: equivalente ? null : totalPJ < totalPF ? 'PJ' : 'PF' },
      pf: { ...pf, imposto: irPF, inss: inssPF, baseInss: baseInssPF, aliquotaInss: v.aliquotaAutonomo,
        total: totalPF, rendaLiquida: rendaLiquidaPF, consumo: consumoPF },
      pj: { simples, aliquota, aliquotaNominal: faixa.aliquota, parcelaDeduzir: faixa.parcelaDeduzir,
        salarioBase, baseInss, inss, complementoInss, baseComplementoInss,
        aliquotaComplementoInss: v.aliquotaComplemento, aliquotaInss: pj.aliquotaInss,
        irProLabore: { ...irProLabore, imposto: irrfProLabore }, irrfProLabore,
        cpp, aliquotaCpp: anexo === 'IV' ? v.aliquotaPatronalAnexoIV : 0,
        total: totalPJ, rendaLiquida: rendaLiquidaPJ, consumo: consumoPJ,
        proLaboreInformado: opcoes.proLabore != null, percentualProLabore: pj.percentualProLabore,
        salarioMinimo: v.piso, tetoInss: v.teto, anexo, receita12Meses },
      ...(opcoes.fatorR ? { fatorR: opcoes.fatorR } : {}),
      hipoteses: p.observacoes, fontes: p.fontes,
    }
  };
}

const ordenar = valores => [...new Set(valores)].sort((a, b) => a - b);
function raizes(funcao, quebras) {
  const resultado = [];
  for (let i = 0; i < quebras.length - 1; i++) {
    const de = quebras[i], ate = quebras[i + 1];
    const a = de + (ate - de) / 3, b = de + 2 * (ate - de) / 3;
    const m = (funcao(b) - funcao(a)) / (b - a);
    if (Math.abs(m) < 1e-10) continue;
    const raiz = a - funcao(a) / m;
    if (raiz > de + 1e-7 && raiz < ate - 1e-7) resultado.push(raiz);
  }
  return resultado;
}

function gerarGraficoCompleto(renda, custos, profissao, p, opcoes) {
  const avaliar = (valor, arredondar) => calcularCompleto(valor, custos, profissao, p, {
    ...opcoes,
    fatorR: opcoes.fatorR?.modo === 'historico'
      ? { ...opcoes.fatorR, simples: valor * opcoes.fatorR.aliquotaEfetiva } : undefined,
  }, arredondar);
  const bruto = valor => avaliar(valor, n => n);
  const v = p.previdencia, r = p.pf.reducaoMensal, limite = p.limiteRendaMensal;
  const dentro = valores => ordenar(valores.filter(n => Number.isFinite(n) && n >= 0 && n <= limite));
  let quebras = dentro([0, limite, v.piso, v.teto, v.piso / p.pj.percentualProLabore,
    v.teto / p.pj.percentualProLabore, p.consumo.limiteNanoempreendedorAnual / p.consumo.mesesAno,
    r.isencaoAte, r.parcialAte, r.isencaoAte / p.pj.percentualProLabore, r.parcialAte / p.pj.percentualProLabore,
    (opcoes.folhaPagamento ?? 0) / p.pj.fatorR.limite,
    ...Object.values(p.pj.anexos).flatMap(faixas => faixas.map(f => f.ate / p.pj.mesesHistorico))]);
  quebras = dentro([...quebras, ...raizes(x => custos + bruto(x).memoria.pf.inss - p.pf.descontoSimplificadoMensal, quebras)]);
  quebras = dentro([...quebras, ...raizes(x => {
    const pj = bruto(x).memoria.pj;
    return pj.inss + pj.complementoInss - p.pf.descontoSimplificadoMensal;
  }, quebras)]);
  quebras = dentro([...quebras, ...raizes(x => x - bruto(x).memoria.pf.deducaoAplicada, quebras),
    ...raizes(x => { const pj = bruto(x).memoria.pj; return pj.salarioBase - pj.irProLabore.deducaoAplicada; }, quebras)]);
  for (const campo of ['pf', 'pj']) {
    const ir = x => campo === 'pf' ? bruto(x).memoria.pf : bruto(x).memoria.pj.irProLabore;
    quebras = dentro([...quebras, ...p.pf.faixas.filter(f => f.ate !== null).flatMap(f => raizes(x => ir(x).base - f.ate, quebras))]);
    quebras = dentro([...quebras, ...raizes(x => ir(x).saldoAntesReducao, quebras)]);
  }
  const diferenca = x => { const c = bruto(x); return c.impostoPF - c.impostoPJ; };
  const pontosEquilibrio = dentro([...raizes(diferenca, quebras), ...quebras.filter(x => Math.abs(diferenca(x)) < 1e-7)]).filter(x => x > 0);
  const limites = dentro([...quebras, ...pontosEquilibrio]);
  const faixasPJ = [];
  for (let i = 0; i < limites.length - 1; i++) {
    const de = limites[i], ate = limites[i + 1];
    if (diferenca((de + ate) / 2) <= 0) continue;
    const anterior = faixasPJ.at(-1);
    if (anterior?.ate === de) anterior.ate = ate;
    else faixasPJ.push({ de, ate });
  }
  // Inclui os dois lados de saltos (Fator R e nanoempreendedor) sem desenhar rampas longas.
  const amostras = dentro([...Array.from({ length: 61 }, (_, i) => i * limite / 60), renda,
    ...limites.flatMap(x => [x - 0.01, x, x + 0.01])]);
  return { ano: p.ano, rendaSimulada: renda, custosFixos: custos, profissao: profissao.codigo,
    folhaFixa: opcoes.folhaPagamento ?? null, rendaMinima: 0, rendaMaxima: limite, faixasPJ, pontosEquilibrio,
    pontos: amostras.map(x => {
      const c = avaliar(x);
      return { renda: x, impostoPF: c.impostoPF, impostoPJ: c.impostoPJ, economiaMensal: c.economiaMensal,
        melhorOpcao: c.melhorOpcao, equivalente: c.memoria.comparativo.equivalente };
    }) };
}

module.exports = { calcularCompleto, gerarGraficoCompleto, validarParametrosCompletos, calcularConsumo };
