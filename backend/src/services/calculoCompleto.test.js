const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularCompleto, calcularConsumo, gerarGraficoCompleto, validarParametrosCompletos } = require('./calculoCompleto');
const base = require('../test/fixtures/parametros2026.json');
const psicologo = { codigo: 'psicologo', utilizaFatorR: true, anexo: 'III' };
const advogado = { codigo: 'advogado', utilizaFatorR: false, anexo: 'IV' };
const perto = (real, esperado, tolerancia = .000001) => assert.ok(Math.abs(real - esperado) < tolerancia, `${real} != ${esperado}`);

test('PF aplica piso/teto do INSS, dedução legal e redutor sem tributar a renda líquida como renda bruta', () => {
  const calcular = (renda, custos = 0) => calcularCompleto(renda, custos, psicologo, base).memoria.pf;
  assert.equal(calcular(0).inss, 0);
  assert.equal(calcular(1000).inss, 324.20);
  assert.equal(calcular(10000).inss, 1695.11);
  assert.equal(calcular(15000).inss, 1695.11);
  for (const renda of [4999.99, 5000]) assert.equal(calcular(renda).imposto, 0);
  const seis = calcular(6000);
  assert.equal(seis.base, 4800);
  perto(seis.reducao, 179.75);
  assert.equal(seis.imposto, 231.52);
  assert.equal(seis.total, 1431.52);
  assert.ok(calcular(7350).reducao < .01);
  assert.equal(calcular(7350.01).reducao, 0);
  const dez = calcular(10000, 1000);
  assert.equal(dez.imposto, 1100.11);
  assert.equal(dez.total, 2795.22);
  assert.equal(dez.rendaLiquida, 6204.78);
});

test('PJ calcula INSS limitado, complemento ao piso, IRPF do titular e CPP apenas no Anexo IV', () => {
  const baixo = calcularCompleto(10000, 0, psicologo, base, { proLabore: 1500 }).memoria.pj;
  assert.equal(baixo.inss, 165); assert.equal(baixo.complementoInss, 24.2); assert.equal(baixo.cpp, 0);
  const alto = calcularCompleto(15000, 0, advogado, base, { proLabore: 10000 }).memoria.pj;
  assert.equal(alto.inss, 932.31); assert.equal(alto.baseInss, 8475.55);
  assert.equal(alto.irrfProLabore, 1584.88); assert.equal(alto.cpp, 2000);
  assert.equal(alto.total, 5192.19);
  const iv = calcularCompleto(10000, 1000, advogado, base, { proLabore: 2800 }).memoria.pj;
  assert.equal(iv.simples, 450); assert.equal(iv.cpp, 560); assert.equal(iv.total, 1318);
});

test('CBS/IBS usa alíquotas de transição, redução de saúde e dispensa; não adiciona 1% ao DAS', () => {
  const pf = calcularConsumo(10000, psicologo, base, 'PF');
  assert.equal(pf.cbs.aliquotaTransicao, .009); assert.equal(pf.ibs.aliquotaTransicao, .001);
  assert.equal(pf.cbs.valorApurado, 36); assert.equal(pf.ibs.valorApurado, 4);
  assert.equal(pf.cbs.valorDispensado, 36); assert.equal(pf.total, 0);
  assert.equal(pf.situacao, 'dispensado');
  const pj = calcularConsumo(10000, psicologo, base, 'PJ', false);
  assert.equal(pj.total, 0); assert.equal(pj.cbs.valorApurado, 0);
  assert.match(pj.motivo, /348/);
  assert.equal(pj.situacao, 'nao_incidente');
});

test('cenário sem dispensa aplica redução profissional e respeita o limite estrito do nanoempreendedor', () => {
  const pf = calcularConsumo(10000, advogado, base, 'PF', false);
  assert.equal(pf.cbs.valorDevido, 63); assert.equal(pf.ibs.valorDevido, 7);
  assert.equal(pf.total, 70); assert.equal(pf.situacao, 'devido');
  assert.equal(calcularConsumo(3374.99, advogado, base, 'PF', false).total, 0);
  assert.ok(calcularConsumo(3375, advogado, base, 'PF', false).total > 0);
  const cobrado = calcularCompleto(10000, 1000, psicologo, base, { proLabore: 2800, cumpreObrigacoesAcessorias: false });
  assert.equal(cobrado.impostoPF, 2835.22); assert.equal(cobrado.impostoPJ, 908);
});

test('todas as taxas adicionais vêm dos parâmetros e conjunto ausente/inválido impede cálculo', () => {
  const p = structuredClone(base);
  p.previdencia.teto = 8000; p.previdencia.aliquotaAutonomo = .19;
  p.consumo.cbs = .01; p.consumo.ibs = .002;
  const c = calcularCompleto(10000, 0, psicologo, p, { cumpreObrigacoesAcessorias: false });
  assert.equal(c.memoria.pf.inss, 1520); assert.equal(c.memoria.pf.consumo.total, 48);
  validarParametrosCompletos(base);
  for (const mudar of [p => delete p.consumo, p => delete p.previdencia, p => p.consumo.ano = 2027,
    p => p.consumo.ibs = -1, p => p.previdencia.teto = 0, p => p.consumo.reducoesPorProfissao.medico = 2]) {
    const invalido = structuredClone(base); mudar(invalido);
    assert.throws(() => validarParametrosCompletos(invalido));
  }
});

test('comparação soma componentes em centavos e renda líquida preserva o pró-labore como transferência ao titular', () => {
  for (const renda of [0, 1000, 5000.01, 7350, 10000, 15000]) {
    const c = calcularCompleto(renda, 1000, advogado, base);
    const { pf, pj, comparativo } = c.memoria;
    perto(pf.total, pf.inss + pf.imposto + pf.consumo.total, .005);
    perto(pj.total, pj.simples + pj.inss + pj.complementoInss + pj.irrfProLabore + pj.cpp + pj.consumo.total, .005);
    perto(pj.rendaLiquida, renda - 1000 - pj.total, .005);
    perto(comparativo.economiaMensal, Math.abs(pj.rendaLiquida - pf.rendaLiquida), .005);
  }
});

test('gráfico usa os mesmos totais e identifica faixas sem interpolar a mudança do Fator R', () => {
  for (const profissao of [psicologo, advogado]) for (const custos of [0, 1000, 9000]) {
    const opcoes = { proLabore: 2800, folhaPagamento: 2800, cumpreObrigacoesAcessorias: false };
    const g = gerarGraficoCompleto(10000, custos, profissao, base, opcoes);
    for (const ponto of g.pontos) {
      const c = calcularCompleto(ponto.renda, custos, profissao, base, opcoes);
      assert.equal(ponto.impostoPF, c.impostoPF); assert.equal(ponto.impostoPJ, c.impostoPJ);
    }
    assert.ok(g.pontos.some(p => Math.abs(p.renda - 10000.01) < .000001));
    for (let renda = 10.37; renda < 15000; renda += 137.13) {
      const c = calcularCompleto(renda, custos, profissao, base, opcoes);
      if (Math.abs(c.impostoPF - c.impostoPJ) > .03) {
        assert.equal(g.faixasPJ.some(f => renda > f.de && renda < f.ate), c.impostoPJ < c.impostoPF, `${renda}/${custos}/${profissao.codigo}`);
      }
    }
  }
});

 test('projeção com pró-labore estimado, zero e histórico mantém consistência em custos elevados', () => {
  const cenarios = [{}, {proLabore:0,folhaPagamento:0}, {proLabore:10000,folhaPagamento:10000},
    {proLabore:1500,folhaPagamento:4000,fatorR:{modo:'historico',anexo:'III',receita12Meses:240000,aliquotaEfetiva:.073,simples:730}}];
  for (const opcoes of cenarios) for (const custos of [0, 9000, 12000]) {
    const g=gerarGraficoCompleto(10000,custos,psicologo,base,opcoes);
    for (let renda=100.37;renda<15000;renda+=121.13) {
      const fatorR=opcoes.fatorR ? {...opcoes.fatorR,simples:renda*.073}:undefined;
      const c=calcularCompleto(renda,custos,psicologo,base,{...opcoes,fatorR});
      if(Math.abs(c.impostoPF-c.impostoPJ)>.03) assert.equal(g.faixasPJ.some(f=>renda>f.de&&renda<f.ate),c.impostoPJ<c.impostoPF);
    }
  }
});
