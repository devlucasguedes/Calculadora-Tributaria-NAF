const assert = require('node:assert/strict');
const SwaggerParser = require('@apidevtools/swagger-parser');
const express = require('express');
const request = require('supertest');
const documento = require('../src/docs/openapi');
const documentacaoRoutes = require('../src/routes/documentacaoRoutes');

async function validar() {
  // O validador resolve referências; o clone preserva o documento publicado.
  await SwaggerParser.validate(structuredClone(documento));
  const metodos = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
  const operacoes = Object.values(documento.paths).flatMap(path =>
    Object.entries(path).filter(([metodo]) => metodos.has(metodo)).map(([, operacao]) => operacao));
  assert.equal(new Set(operacoes.map(op => op.operationId)).size, operacoes.length, 'operationId deve ser único');
  assert.equal(documento.servers[0].url, '/', 'Try it out deve usar a origem e porta atuais');

  // Verifica a publicação e os assets locais sem inicializar Prisma ou um banco.
  const app = express();
  app.use(documentacaoRoutes);
  const json = await request(app).get('/openapi.json').expect(200).expect('Content-Type', /json/);
  assert.deepEqual(json.body, documento);
  const html = await request(app).get('/docs').redirects(1).expect(200).expect('Content-Type', /html/);
  assert.match(html.text, /swagger-ui/);
  await request(app).get('/docs/swagger-ui.css').expect(200).expect('Content-Type', /css/);
  await request(app).get('/docs/swagger-ui-bundle.js').expect(200).expect('Content-Type', /javascript/);
  const configuracao = await request(app).get('/docs/swagger-ui-init.js').expect(200);
  assert.match(configuracao.text, /"url": "\/openapi.json"/);
  assert.match(configuracao.text, /"validatorUrl": null/);
  console.log(`OpenAPI válido: ${operacoes.length} operações. JSON, Swagger UI e assets locais disponíveis.`);
}

validar().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
