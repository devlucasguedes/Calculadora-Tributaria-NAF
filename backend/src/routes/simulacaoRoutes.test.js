const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const dono = '11111111-1111-4111-8111-111111111111';
const outro = '22222222-2222-4222-8222-222222222222';
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const idOutro = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
let registros, falhar, chamadas;
const selecionar = (item, select) => Object.fromEntries(Object.keys(select).map(campo => [campo, item[campo]]));
const filtrar = where => registros.filter(item => Object.entries(where).every(([campo, valor]) => {
  if (valor && typeof valor === 'object' && !(valor instanceof Date)) {
    const atual = new Date(item[campo]).getTime();
    return (valor.gte == null || atual >= valor.gte.getTime()) && (valor.lte == null || atual <= valor.lte.getTime());
  }
  return item[campo] === valor;
}));
const conferir = () => { chamadas++; if (falhar) throw new Error('postgres://senha-interna'); };
require.cache[require.resolve('../config/prisma')] = { exports: {
  user: { findUnique: async ({ where }) => [dono, outro].includes(where.id) ? { id: where.id } : null },
  simulacao: {
    count: async ({ where }) => { conferir(); return filtrar(where).length; },
    findMany: async ({ where, select, orderBy, skip = 0, take }) => {
      conferir();
      assert.deepEqual(orderBy, [{ createdAt: 'desc' }, { id: 'desc' }]);
      const lista = filtrar(where).map(item => selecionar(item, select));
      return take == null ? lista.slice(skip) : lista.slice(skip, skip + take);
    },
    findFirst: async ({ where, select }) => { conferir(); const item = filtrar(where)[0]; return item ? selecionar(item, select) : null; },
    deleteMany: async ({ where }) => { conferir(); const ids = filtrar(where).map(item => item.id); registros = registros.filter(item => !ids.includes(item.id)); return { count: ids.length }; },
  },
} };
const routes = require('./simulacaoRoutes');
let server, url;
before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/simulacoes', routes);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  url = `http://127.0.0.1:${server.address().port}/api/simulacoes`;
});
after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
beforeEach(() => {
  const dados = { tipoProfissao: 'psicologo', faturamento: 10000, custos: 1000, impostoPF: 1566.27, impostoPJ: 908,
    melhorOpcao: 'Pessoa Jurídica (PJ)', economiaMensal: 658.27, ano: 2026, memoria: { ano: 2026, pf: { imposto: 1566.27 }, pj: { total: 908 } }, createdAt: '2026-12-06T12:00:00Z' };
  registros = [{ ...dados, id, userId: dono }, { ...dados, id: idOutro, userId: outro }];
  falhar = false; chamadas = 0;
});
const request = (suffix = '', method = 'GET', userId = dono) => fetch(url + suffix, {
  method, headers: userId ? { Authorization: 'Bearer ' + jwt.sign({ id: userId }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '1h' }) } : {},
});

test('todas as operações exigem autenticação antes de acessar as simulações', async () => {
  for (const [suffix, method] of [['', 'GET'], ['/' + id, 'GET'], ['/' + id, 'DELETE']]) {
    assert.equal((await request(suffix, method, null)).status, 401);
  }
  assert.equal(chamadas, 0);
});

test('listagem contém apenas simulações do usuário e não expõe seu identificador interno', async () => {
  const response = await request('?userId=' + outro);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const data = await response.json();
  assert.deepEqual(data.map(item => item.id), [id]);
  assert.equal(data[0].userId, undefined);
  assert.deepEqual(data[0].memoria, registros[0].memoria);
});

test('consulta individual devolve memória persistida e aceita registros antigos sem memória', async () => {
  const response = await request('/' + id);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).memoria, registros[0].memoria);
  registros[0].ano = null; registros[0].memoria = null;
  assert.equal((await (await request('/' + id)).json()).memoria, null);
});

test('ID de outra conta e ID inexistente têm a mesma resposta e não podem ser excluídos', async () => {
  for (const method of ['GET', 'DELETE']) {
    const alheio = await request('/' + idOutro, method);
    const ausente = await request('/cccccccc-cccc-4ccc-8ccc-cccccccccccc', method);
    assert.equal(alheio.status, 404); assert.equal(ausente.status, 404);
    assert.deepEqual(await alheio.json(), await ausente.json());
  }
  assert.equal(registros.length, 2);
});

test('exclusão remove somente a simulação do proprietário e retorna 204 sem corpo', async () => {
  const response = await request('/' + id, 'DELETE');
  assert.equal(response.status, 204); assert.equal(await response.text(), '');
  assert.equal((await request('/' + id)).status, 404);
  assert.equal((await request('/' + id, 'DELETE')).status, 404);
  assert.deepEqual(await (await request()).json(), []);
  assert.equal(registros[0].id, idOutro);
});

test('ID malformado é rejeitado sem consultar ou excluir registros', async () => {
  for (const method of ['GET', 'DELETE']) assert.equal((await request('/nao-e-uuid', method)).status, 400);
  assert.equal(chamadas, 0);
});

test('falha de armazenamento retorna 503 genérico sem vazar detalhes nem apagar dados', async t => {
  t.mock.method(console, 'error', () => {}); falhar = true;
  for (const [suffix, method] of [['', 'GET'], ['/' + id, 'GET'], ['/' + id, 'DELETE']]) {
    const response = await request(suffix, method);
    assert.equal(response.status, 503); assert.doesNotMatch(await response.text(), /postgres|senha-interna/);
  }
  assert.equal(registros.length, 2);
});

test('histórico aceita filtros de profissão/período e paginação com X-Total-Count', async () => {
  registros.push({ ...registros[0], id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', tipoProfissao: 'advogado', createdAt: '2026-11-01T12:00:00Z' });
  let res = await request('?profissao=advogado');
  assert.equal(res.status, 200); assert.equal(res.headers.get('x-total-count'), '1');
  assert.equal((await res.json()).length, 1);
  res = await request('?de=2026-12-01&ate=2026-12-31');
  assert.deepEqual((await res.json()).map(i => i.id), [id]);
  res = await request('?pagina=2&limite=1');
  assert.equal(res.headers.get('x-total-count'), '2');
  assert.equal((await res.json()).length, 1);
});

test('filtros e paginação inválidos retornam 400 padronizado', async () => {
  for (const q of ['?de=banana', '?de=2026-12-31&ate=2026-01-01', '?pagina=0', '?limite=101', '?profissao=!!']) {
    const res = await request(q);
    assert.equal(res.status, 400, q);
    assert.equal(typeof (await res.json()).error, 'string');
  }
});
