const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const inicial = require('../test/fixtures/parametros2026.json');
let dados, salvos, falhar, anoCadastrado;
const userId = 'conta-de-teste';
const prisma = {
  parametrosTributarios: { findUnique: async ({ where }) => {
    if (falhar) throw new Error('Banco indisponível');
    return where.ano === anoCadastrado ? { ano: anoCadastrado, dados, atualizadoEm: new Date('2026-01-01T00:00:00Z') } : null;
  } },
  profissao: { findFirst: async ({ where }) => where.codigo === 'psicologo'
    ? { codigo: 'psicologo', anexo: 'III', utilizaFatorR: true, permiteComparativo: true } : null },
  user: { findUnique: async () => ({ id: userId }) },
  simulacao: {
    create: async ({ data }) => { const registro = structuredClone({ id: String(salvos.length + 1), ...data }); salvos.push(registro); return registro; },
    findMany: async () => salvos
  }
};
require.cache[require.resolve('../config/prisma')] = { exports: prisma };
const parametroRoutes = require('./parametroRoutes');
const calculoRoutes = require('./calculoRoutes');
let server, url;
const token = jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '1h' });
before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/parametros', parametroRoutes);
  app.use('/calculos', calculoRoutes);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  url = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => { dados = structuredClone(inicial); salvos = []; falhar = false; anoCadastrado = 2026; });
after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
const post = entrada => fetch(url + '/calculos', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(entrada) });

test('consulta pública retorna dados do ano e impede cache de valores antigos', async () => {
  const response = await fetch(url + '/api/parametros?ano=2026');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.equal(body.ano, 2026);
  assert.deepEqual(body.pf.faixas, inicial.pf.faixas);
  assert.deepEqual(body.pj.anexos, inicial.pj.anexos);
});

test('ano ausente ou malformado retorna 400; ano sem cadastro retorna 404', async () => {
  for (const query of ['', '?ano=abc', '?ano=2026.5', '?ano=2026extra', '?ano[]=2026', '?ano=2026&ano=2025']) {
    assert.equal((await fetch(url + '/api/parametros' + query)).status, 400, query);
  }
  assert.equal((await fetch(url + '/api/parametros?ano=2025')).status, 404);
});

test('outro ano cadastrado usa seus próprios parâmetros no GET e na simulação', async () => {
  anoCadastrado = 2027;
  dados.pj.anexos.III[0].aliquota = 0.08;
  const response = await fetch(url + '/api/parametros?ano=2027');
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ano, 2027);
  const calculo = await post({ ano: 2027, tipoProfissao: 'psicologo', faturamento: 10000, custos: 0 });
  assert.equal(calculo.status, 201);
  const body = await calculo.json();
  assert.equal(body.memoria.ano, 2027);
  assert.equal(body.memoria.pj.simples, 800);
});

test('edição no banco aparece no GET e nos novos cálculos, sem alterar a memória do histórico', async () => {
  const entrada = { ano: 2026, tipoProfissao: 'psicologo', faturamento: 10000, custos: 1000 };
  const primeira = await post(entrada);
  assert.equal(primeira.status, 201);
  const anterior = await primeira.json();
  dados.pj.anexos.III[0].aliquota = 0.07;
  assert.equal((await (await fetch(url + '/api/parametros?ano=2026')).json()).pj.anexos.III[0].aliquota, 0.07);
  const nova = await (await post(entrada)).json();
  assert.ok(Math.abs(nova.calculo.impostoPJ - anterior.calculo.impostoPJ - 100) < 0.000001);
  assert.equal(nova.memoria.ano, 2026);
  assert.equal(nova.memoria.pj.aliquotaNominal, 0.07);
  assert.deepEqual(salvos[0].memoria, anterior.memoria);
});

test('ano inexistente, profissão desconhecida e entradas inválidas não geram registros', async () => {
  const entrada = { ano: 2026, tipoProfissao: 'psicologo', faturamento: 10000, custos: 1000 };
  assert.equal((await post({ ...entrada, ano: 2025 })).status, 404);
  for (const alteracao of [{ tipoProfissao: 'inexistente' }, { faturamento: '123abc' }, { faturamento: -1 }, { custos: -1 }, { faturamento: 15001 }]) {
    assert.equal((await post({ ...entrada, ...alteracao })).status, 400);
  }
  assert.equal(salvos.length, 0);
});

test('configuração inválida e banco indisponível retornam 503 sem tabela fixa de reserva', async () => {
  dados.pf.faixas = [];
  assert.equal((await fetch(url + '/api/parametros?ano=2026')).status, 503);
  assert.equal((await post({ ano: 2026, tipoProfissao: 'psicologo', faturamento: 10000 })).status, 503);
  dados = structuredClone(inicial);
  falhar = true;
  assert.equal((await fetch(url + '/api/parametros?ano=2026')).status, 503);
  assert.equal(salvos.length, 0);
});
