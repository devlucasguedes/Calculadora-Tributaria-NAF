const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { rotaNaoEncontrada, tratarErros } = require('./errorHandler');

let server, url;
before(async () => {
  const app = express();
  app.use(express.json());
  app.get('/ok', (req, res) => res.json({ status: 'ok' }));
  app.get('/boom', () => { throw new Error('detalhe interno secreto'); });
  app.get('/conhecido', (req, res, next) => next(Object.assign(new Error('Entrada inválida.'), { status: 400 })));
  app.use(rotaNaoEncontrada);
  app.use(tratarErros);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  url = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));

test('rota inexistente retorna 404 no formato padrão { error }', async () => {
  const res = await fetch(`${url}/nao-existe`);
  assert.equal(res.status, 404);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await res.json(), { error: 'Rota não encontrada: GET /nao-existe.' });
});

test('erro imprevisto retorna 500 padronizado sem vazar detalhes internos', async () => {
  const res = await fetch(`${url}/boom`);
  assert.equal(res.status, 500);
  const body = await res.json();
  assert.deepEqual(body, { error: 'Erro interno do servidor. Tente novamente.' });
  assert.ok(!JSON.stringify(body).includes('secreto'));
});

test('erro com status conhecido mantém status e mensagem', async () => {
  const res = await fetch(`${url}/conhecido`);
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'Entrada inválida.' });
});

test('JSON malformado retorna 400 no formato padrão', async () => {
  const res = await fetch(`${url}/ok`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{quebrado' });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'Envie um objeto JSON válido.' });
});
