const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const inicial = require('../test/fixtures/parametros2026.json');
const userId = '11111111-1111-4111-8111-111111111111';
let dados, registros, falhar;
require.cache[require.resolve('../config/prisma')] = { exports: {
  user: { findUnique: async () => ({ id: userId }) },
  parametrosTributarios: { findUnique: async ({ where }) => where.ano === 2026 ? { dados, atualizadoEm: new Date('2026-01-01T00:00:00Z') } : null },
  profissao: { findFirst: async ({ where }) => ({
    psicologo: { codigo: 'psicologo', nome: 'Psicólogo(a)', utilizaFatorR: true, anexo: 'III', permiteComparativo: true },
    medico: { codigo: 'medico', nome: 'Médico(a)', utilizaFatorR: true, anexo: 'III', permiteComparativo: false },
    advogado: { codigo: 'advogado', nome: 'Advogado(a)', utilizaFatorR: false, anexo: 'IV', permiteComparativo: true },
  })[where.codigo] ?? null },
  simulacao: { create: async ({ data }) => {
    if (falhar) throw new Error('falha-interna-do-banco');
    const salvo = structuredClone({ id: randomUUID(), createdAt: new Date().toISOString(), ...data });
    registros.push(salvo); return salvo;
  } },
} };
const routes = require('./simulacaoRoutes');
let server, url;
before(async () => {
  const app = express(); app.use(express.json()); app.use('/api/simulacoes', routes);
  app.use(require('../middlewares/jsonErrorHandler'));
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  url = `http://127.0.0.1:${server.address().port}/api/simulacoes`;
});
after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
beforeEach(() => { dados = structuredClone(inicial); registros = []; falhar = false; });
const entrada = () => ({ profissao: 'psicologo', ano: 2026, rendaMensal: 10000, custosMensais: 1000, folhaPagamento: 2800 });
const post = (body, autenticado = true) => fetch(url, { method: 'POST', headers: {
  'Content-Type': 'application/json', ...(autenticado ? { Authorization: 'Bearer ' + jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback_secret') } : {}),
}, body: JSON.stringify(body) });

test('POST calcula no servidor, ignora resultados/usuário enviados pelo cliente e salva memória e entradas', async () => {
  const response = await post({ ...entrada(), userId: 'outra-conta', impostoPF: 0, impostoPJ: 0, memoria: { forjada: true } });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(response.headers.get('location'), '/api/simulacoes/' + body.simulacao.id);
  assert.equal(body.simulacao.userId, undefined);
  assert.ok(Math.abs(body.simulacao.impostoPF - 2795.22) < .000001);
  assert.ok(Math.abs(body.simulacao.impostoPJ - 908) < .000001);
  assert.equal(body.memoria.fatorR.anexo, 'III'); assert.equal(body.memoria.fatorR.fatorR, .28);
  assert.equal(registros[0].userId, userId);
  assert.deepEqual(body.memoria, registros[0].memoria);
  assert.equal(body.memoria.entrada.folhaPagamento, 2800);
  assert.equal(body.memoria.forjada, undefined);
  const ponto = body.pontoEquilibrio.pontos.find(p => p.renda === 10000);
  assert.ok(Math.abs(ponto.impostoPJ - body.simulacao.impostoPJ) < .005);
});

test('folha informada define III/V inclusive no limite em centavos e com folha zero', async () => {
  for (const [folha, anexo, simples] of [[2799.99, 'V', 1550], [2800, 'III', 600], [2800.01, 'III', 600], [0, 'V', 1550]]) {
    const response = await post({ ...entrada(), folhaPagamento: folha });
    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.memoria.fatorR.anexo, anexo); assert.equal(body.memoria.pj.simples, simples);
  }
});

test('histórico usa os meses reais e pró-labore pode ser separado da folha total', async () => {
  const historico = Array.from({ length: 12 }, () => ({ receita: 20000, folha: 6000 }));
  const response = await post({ ...entrada(), profissao: 'medico', modoFatorR: 'historico', historico, folhaPagamento: 4000, proLabore: 1500 });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.memoria.fatorR.receita12Meses, 240000);
  assert.equal(body.memoria.fatorR.folha12Meses, 72000);
  assert.equal(body.memoria.pj.simples, 730); assert.equal(body.memoria.pj.inss, 165);
  assert.equal(body.memoria.entrada.historico.length, 12);
  assert.equal(body.pontoEquilibrio.pontos.find(p => p.renda === 10000).impostoPJ, 919.2);
});

test('redutor de 2026 usa renda bruta e parâmetros atualizados são lidos a cada POST', async () => {
  const response = await post({ ...entrada(), rendaMensal: 6000, custosMensais: 649.60, folhaPagamento: 1680 });
  const body = await response.json();
  assert.ok(Math.abs(body.memoria.pf.imposto - 78.60) < .01);
  assert.ok(Math.abs(body.memoria.pf.reducao - 179.75) < .01);
  dados.pj.anexos.III[0].aliquota = .07;
  const outro = await (await post(entrada())).json();
  assert.equal(outro.memoria.pj.simples, 700);
  assert.ok(Math.abs(registros[0].memoria.pj.simples - 360) < .001);
});

test('profissão sem Fator R usa o anexo cadastrado e dispensa folha', async () => {
  const payload = { ...entrada(), profissao: 'advogado' }; delete payload.folhaPagamento;
  const response = await post(payload); assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.memoria.pj.anexo, 'IV'); assert.equal(body.memoria.pj.simples, 450);
  assert.equal(body.memoria.fatorR, undefined);
});

test('validação impede persistência de dados incompletos, inválidos ou histórico ambíguo', async () => {
  for (const alteracao of [
    { folhaPagamento: undefined }, { custosMensais: undefined }, { rendaMensal: true }, { rendaMensal: '123abc' },
    { rendaMensal: -1 }, { rendaMensal: 15001 }, { custosMensais: null }, { folhaPagamento: '' },
    { proLabore: 3000 }, { folhaPagamento: 12.345 }, { profissao: 'inexistente' }, { ano: '2026extra' },
    { cumpreObrigacoesAcessorias: 'sim' }, { modoFatorR: 'outro' }, { historico: [] }, { modoFatorR: 'historico', historico: [] },
  ]) assert.equal((await post({ ...entrada(), ...alteracao })).status, 400, JSON.stringify(alteracao));
  assert.equal((await post({ ...entrada(), ano: 2025 })).status, 404);
  assert.equal((await post(null)).status, 400);
  assert.equal((await post([])).status, 400);
  assert.equal(registros.length, 0);
});

test('POST exige autenticação e falha de persistência não retorna sucesso', async t => {
  assert.equal((await post(entrada(), false)).status, 401);
  t.mock.method(console, 'error', () => {}); falhar = true;
  const response = await post(entrada()); assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /falha-interna/);
  assert.equal(registros.length, 0);
});

 test('CBS/IBS e previdência ausentes impedem a gravação e a condição de dispensa é persistida', async () => {
  const response = await post({ ...entrada(), cumpreObrigacoesAcessorias: false });
  const body = await response.json();
  assert.equal(response.status, 201);
  assert.equal(body.memoria.pf.consumo.total, 40);
  assert.equal(body.memoria.pj.consumo.total, 0);
  assert.equal(body.memoria.entrada.cumpreObrigacoesAcessorias, false);
  delete dados.consumo;
  assert.equal((await post(entrada())).status, 503);
  assert.equal(registros.length, 1);
});
