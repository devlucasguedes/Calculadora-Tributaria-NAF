const { test } = require('node:test');
const assert = require('node:assert/strict');
const email = require('./emailService');

const simulacao = { tipoProfissao: 'psicologo', ano: 2026, faturamento: 10000, custos: 1000,
  impostoPF: 2795.22, impostoPJ: 908, melhorOpcao: 'Pessoa Jurídica (PJ)', economiaMensal: 1887.22 };

test('valida e normaliza e-mail; rejeita inválido com 400', () => {
  assert.equal(email.validarEmail(' Pessoa@Exemplo.com '), 'pessoa@exemplo.com');
  for (const ruim of ['', 'sem-arroba', 'a@b', 42, null]) {
    assert.throws(() => email.validarEmail(ruim), e => e.status === 400);
  }
});

test('comparativo contém PF, PJ, melhor opção e aviso de estimativa', () => {
  const { assunto, texto } = email.montarComparativo(simulacao);
  assert.match(assunto, /PF x PJ/);
  assert.match(texto, /Pessoa Física \(PF\)/);
  assert.match(texto, /Pessoa Jurídica \(PJ\)/);
  assert.match(texto, /estimativas/);
});

test('sem SMTP, envio é simulado e não falha', async () => {
  const r = await email.enviarComparativo(simulacao, 'pessoa@exemplo.com', { env: {} });
  assert.deepEqual(r, { enviado: false, modo: 'simulado' });
});

test('com transporte injetado, envia para o destino certo', async () => {
  const enviados = [];
  const transporter = { sendMail: async msg => { enviados.push(msg); } };
  const r = await email.enviarComparativo(simulacao, 'pessoa@exemplo.com', { env: {}, transporter });
  assert.deepEqual(r, { enviado: true, modo: 'smtp' });
  assert.equal(enviados[0].to, 'pessoa@exemplo.com');
});

test('contato valida campos e usa NAF_EMAIL com replyTo', async () => {
  await assert.rejects(() => email.enviarContato({ nome: '', email: 'a@b.com', mensagem: 'oi' }, { env: {} }),
    e => e.status === 400);
  const enviados = [];
  const transporter = { sendMail: async msg => { enviados.push(msg); } };
  await email.enviarContato({ nome: 'Ana', email: 'ana@exemplo.com', mensagem: 'Preciso de ajuda.' },
    { env: { NAF_EMAIL: 'naf@exemplo.edu' }, transporter });
  assert.equal(enviados[0].to, 'naf@exemplo.edu');
  assert.equal(enviados[0].replyTo, 'ana@exemplo.com');
});

test('falha do SMTP vira 503 padronizado', async () => {
  const transporter = { sendMail: async () => { throw new Error('smtp caiu'); } };
  await assert.rejects(() => email.enviarComparativo(simulacao, 'pessoa@exemplo.com', { env: {}, transporter }),
    e => e.status === 503);
});
