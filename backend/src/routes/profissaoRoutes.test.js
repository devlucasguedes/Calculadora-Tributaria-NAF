const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

let registros = [];
let falhar = false;
require.cache[require.resolve('../config/prisma')] = { exports: {
  profissao: { findMany: async () => {
    if (falhar) throw new Error('Banco indisponível');
    return registros;
  } }
} };
const routes = require('./profissaoRoutes');
let server, url;
before(async () => {
  const app = express();
  app.use('/api/profissoes', routes);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  url = `http://127.0.0.1:${server.address().port}/api/profissoes`;
});
after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));

test('catálogo é público, preserva os metadados do banco e reflete alterações na consulta seguinte', async () => {
  registros = [{ codigo: 'exemplo', nome: 'Exemplo', utilizaFatorR: true, permiteComparativo: false, anexo: 'III' }];
  const primeira = await fetch(url);
  assert.equal(primeira.status, 200);
  assert.equal(primeira.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await primeira.json(), registros);
  registros = [{ ...registros[0], nome: 'Nome atualizado', utilizaFatorR: false, anexo: 'IV' }];
  assert.deepEqual(await (await fetch(url)).json(), registros);
});

test('catálogo vazio retorna uma lista vazia, sem fallback fixo', async () => {
  registros = [];
  assert.deepEqual(await (await fetch(url)).json(), []);
});

test('falha no banco retorna 503 sem expor detalhes internos', async (t) => {
  t.mock.method(console, 'error', () => {});
  falhar = true;
  const response = await fetch(url);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Não foi possível carregar as profissões. Tente novamente.' });
});
