const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularTributos: calcularComParametros, gerarPontoEquilibrio: gerarComParametros, memoriaPF } = require('./tributacao');
const parametros2026 = require('../test/fixtures/parametros2026.json');
// Verifica também a regressão do modelo anterior como um conjunto explícito de parâmetros.
const legado = structuredClone(parametros2026);
legado.pf.descontoSimplificadoMensal = 0;
legado.pf.reducaoMensal.reducaoMaxima = 0;
legado.pf.reducaoMensal.parcela = 0;
legado.pf.reducaoMensal.coeficiente = 0;
const perfil = codigo => ({ codigo, anexo: codigo === 'advogado' ? 'IV' : 'III', utilizaFatorR: codigo !== 'advogado', permiteComparativo: ['psicologo', 'arquiteto', 'advogado'].includes(codigo) });
const calcularTributos = (renda, custos, codigo) => calcularComParametros(renda, custos, perfil(codigo), legado);
const gerarPontoEquilibrio = (renda, custos, codigo) => gerarComParametros(renda, custos, perfil(codigo), legado);
const perto = (valor, esperado, margem = 1e-7) => assert.ok(Math.abs(valor - esperado) < margem, `${valor} != ${esperado}`);

test('IRPF 2026 aplica desconto simplificado e redução conforme exemplos da Receita Federal', () => {
  for (const renda of [3036, 4000, 5000]) perto(memoriaPF(renda, 0, parametros2026).imposto, 0);
  perto(memoriaPF(6000, 649.60, parametros2026).imposto, 382.88);
  perto(memoriaPF(7607.20, 0, parametros2026).imposto, 1016.27);
  const livroCaixa = memoriaPF(10000, 1000, parametros2026);
  perto(livroCaixa.deducaoAplicada, 1000);
  perto(livroCaixa.imposto, 1566.27);
});

test('alterações nas alíquotas e no piso do conjunto recebido mudam o cálculo sem constantes de reserva', () => {
  const alterados = structuredClone(parametros2026);
  alterados.pf.faixas.at(-1).aliquota = 0.30;
  alterados.pj.anexos.III[0].aliquota = 0.07;
  const calculo = calcularComParametros(10000, 1000, perfil('psicologo'), alterados);
  perto(calculo.impostoPF, 1791.27);
  perto(calculo.impostoPJ, 1008);
  alterados.pj.salarioMinimo = 2000;
  perto(calcularComParametros(1000, 0, perfil('psicologo'), alterados).memoria.pj.inss, 220);
});

test('projeção usa os mesmos parâmetros de 2026, inclusive redutor e limites alterados', () => {
  const config = structuredClone(parametros2026);
  config.limiteRendaMensal = 14000;
  for (const custos of [0, 800, 3500, 12000]) {
    const grafico = gerarComParametros(10000, custos, perfil('psicologo'), config);
    assert.equal(grafico.rendaMaxima, 14000);
    for (const ponto of grafico.pontos) {
      const calculo = calcularComParametros(ponto.renda, custos, perfil('psicologo'), config);
      perto(ponto.impostoPF, calculo.impostoPF);
      perto(ponto.impostoPJ, calculo.impostoPJ);
    }
    for (let renda = 0.37; renda < 14000; renda += 19.13) {
      const calculo = calcularComParametros(renda, custos, perfil('psicologo'), config);
      assert.equal(grafico.faixasPJ.some(f => renda > f.de && renda < f.ate), calculo.impostoPJ < calculo.impostoPF);
    }
  }
});

test('preserva os valores do comparativo anterior para as três profissões', () => {
  for (const profissao of ['psicologo', 'arquiteto']) {
    const resultado = calcularTributos(10000, 1000, profissao);
    perto(resultado.impostoPF, 1566.27);
    perto(resultado.impostoPJ, 908);
    assert.equal(resultado.melhorOpcao, 'Pessoa Jurídica (PJ)');
    perto(resultado.economiaMensal, 658.27);
  }
  const advogado = calcularTributos(10000, 1000, 'advogado');
  perto(advogado.impostoPJ, 758);
  perto(advogado.economiaMensal, 808.27);
});
test('preserva isenção, deduções e piso do pró-labore', () => {
  const isento = calcularTributos(2000, 300, 'psicologo');
  assert.equal(isento.impostoPF, 0);
  perto(isento.impostoPJ, 298.31);
  const deducoes = calcularTributos(5000, 800, 'psicologo');
  perto(deducoes.impostoPF, 269.51);
  perto(deducoes.impostoPJ, 478.31);
  assert.equal(deducoes.melhorOpcao, 'Pessoa Física (PF)');
});
test('localiza o equilíbrio antes do piso variável do pró-labore', () => {
  const grafico = gerarPontoEquilibrio(10000, 0, 'psicologo');
  assert.equal(grafico.pontosEquilibrio.length, 1);
  perto(grafico.pontosEquilibrio[0], 5056);
  perto(grafico.faixasPJ[0].de, 5056);
  assert.equal(grafico.faixasPJ[0].ate, 15000);
  const equilibrio = calcularTributos(5056, 0, 'psicologo');
  perto(equilibrio.impostoPF, equilibrio.impostoPJ);
  assert.equal(calcularTributos(5055.99, 0, 'psicologo').melhorOpcao, 'Pessoa Física (PF)');
  assert.equal(calcularTributos(5056.01, 0, 'psicologo').melhorOpcao, 'Pessoa Jurídica (PJ)');
});
test('advogado tem ponto distinto e custos fixos deslocam o equilíbrio', () => {
  perto(gerarPontoEquilibrio(10000, 0, 'advogado').pontosEquilibrio[0], 4726.260869565217);
  const grafico = gerarPontoEquilibrio(10000, 1000, 'psicologo');
  perto(grafico.pontosEquilibrio[0], 6426.330076004343);
  const tributos = calcularTributos(grafico.pontosEquilibrio[0], 1000, 'psicologo');
  perto(tributos.impostoPF, tributos.impostoPJ);
});
test('não inventa ponto de equilíbrio quando a PJ não ganha no intervalo', () => {
  const grafico = gerarPontoEquilibrio(15000, 12000, 'psicologo');
  assert.deepEqual(grafico.faixasPJ, []);
  assert.deepEqual(grafico.pontosEquilibrio, []);
  assert.equal(grafico.rendaMaxima, 15000);
});
test('igualdade no teto não é classificada como faixa favorável à PJ', () => {
  const grafico = gerarPontoEquilibrio(15000, 6742.8, 'psicologo');
  assert.deepEqual(grafico.faixasPJ, []);
  assert.equal(grafico.pontosEquilibrio.length, 1);
  perto(grafico.pontosEquilibrio[0], 15000);
});
test('amostras e faixas coincidem com o cálculo do servidor em vários cenários', () => {
  for (const profissao of ['psicologo', 'arquiteto', 'advogado']) {
    for (const custos of [0, 800, 3500, 6742.79, 12000, 20000]) {
      const grafico = gerarPontoEquilibrio(4321.98, custos, profissao);
      assert.ok(grafico.pontos.some(p => p.renda === 4321.98));
      assert.equal(grafico.pontos[0].renda, 0);
      assert.equal(grafico.pontos.at(-1).renda, 15000);
      for (const ponto of grafico.pontos) {
        const calculo = calcularTributos(ponto.renda, custos, profissao);
        perto(ponto.impostoPF, calculo.impostoPF);
        perto(ponto.impostoPJ, calculo.impostoPJ);
      }
      for (let renda = 0.37; renda < 15000; renda += 17.13) {
        const calculo = calcularTributos(renda, custos, profissao);
        assert.equal(grafico.faixasPJ.some(f => renda > f.de && renda < f.ate), calculo.impostoPJ < calculo.impostoPF);
      }
    }
  }
});
test('não projeta profissões fora do comparativo nem entradas inválidas', () => {
  assert.equal(gerarPontoEquilibrio(10000, 0, 'medico'), null);
  assert.equal(gerarPontoEquilibrio(10000, 0, 'dentista'), null);
  assert.equal(gerarPontoEquilibrio(15000.01, 0, 'psicologo'), null);
  assert.equal(gerarPontoEquilibrio(NaN, 0, 'psicologo'), null);
  assert.equal(gerarPontoEquilibrio(10000, -1, 'psicologo'), null);
});
