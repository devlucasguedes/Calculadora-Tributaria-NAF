// Envio de e-mails (item opcional 2.6): resultado do comparativo e contato NAF.
// Configuração por variáveis de ambiente: SMTP_HOST, SMTP_PORT, SMTP_SECURE,
// SMTP_USER, SMTP_PASS, MAIL_FROM e NAF_EMAIL. Sem SMTP configurado, o serviço
// opera em modo simulado: registra no log e informa enviado=false, sem falhar.
const nodemailer = require('nodemailer');

class EmailError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validarEmail(email, campo = 'e-mail') {
  if (typeof email !== 'string' || !EMAIL_RE.test(email.trim()) || email.trim().length > 254) {
    throw new EmailError(400, `Informe um ${campo} válido.`);
  }
  return email.trim().toLowerCase();
}

function textoObrigatorio(valor, campo, maximo) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw new EmailError(400, `Informe ${campo}.`);
  }
  if (valor.trim().length > maximo) {
    throw new EmailError(400, `O campo ${campo} excede ${maximo} caracteres.`);
  }
  return valor.trim();
}

function smtpConfigurado(env = process.env) {
  return Boolean(env.SMTP_HOST);
}

let transporte;
function obterTransporte(env = process.env) {
  if (!transporte) {
    transporte = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT || 587),
      secure: String(env.SMTP_SECURE || '').toLowerCase() === 'true',
      ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}),
    });
  }
  return transporte;
}

// transporter injetável para testes; em produção usa o SMTP do ambiente.
async function enviar({ para, assunto, texto, responderPara }, { env = process.env, transporter } = {}) {
  if (!transporter && !smtpConfigurado(env)) {
    console.info(`[email simulado] para=${para} assunto="${assunto}" (SMTP não configurado)`);
    return { enviado: false, modo: 'simulado' };
  }
  try {
    await (transporter || obterTransporte(env)).sendMail({
      from: env.MAIL_FROM || env.SMTP_USER || 'calculadora-naf@localhost',
      to: para, subject: assunto, text: texto,
      ...(responderPara ? { replyTo: responderPara } : {}),
    });
  } catch (error) {
    console.error('Falha ao enviar e-mail:', error);
    throw new EmailError(503, 'Não foi possível enviar o e-mail. Tente novamente em instantes.');
  }
  return { enviado: true, modo: 'smtp' };
}

const brl = valor => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function montarComparativo(simulacao) {
  const linhas = [
    'Olá! Segue o resultado da sua simulação na Calculadora Tributária NAF (Universidade Christus).',
    '',
    `Profissão: ${simulacao.tipoProfissao}`,
    `Ano dos parâmetros: ${simulacao.ano ?? 'não informado'}`,
    `Renda mensal: ${brl(simulacao.faturamento)}`,
    `Custos mensais: ${brl(simulacao.custos)}`,
    `Imposto como Pessoa Física (PF): ${brl(simulacao.impostoPF)}`,
    `Imposto como Pessoa Jurídica (PJ): ${brl(simulacao.impostoPJ)}`,
    `Melhor opção estimada: ${simulacao.melhorOpcao}`,
    `Economia mensal estimada: ${brl(simulacao.economiaMensal)}`,
    '',
    'Aviso: os valores são estimativas geradas pelo simulador e não substituem a análise de um profissional de contabilidade. Procure o NAF para atendimento.',
  ];
  return { assunto: 'Seu comparativo PF x PJ — Calculadora Tributária NAF', texto: linhas.join('\n') };
}

async function enviarComparativo(simulacao, emailDestino, opcoes) {
  const para = validarEmail(emailDestino, 'e-mail de destino');
  const { assunto, texto } = montarComparativo(simulacao);
  return enviar({ para, assunto, texto }, opcoes);
}

async function enviarContato({ nome, email, mensagem } = {}, opcoes = {}) {
  const nomeLimpo = textoObrigatorio(nome, 'o seu nome', 120);
  const emailLimpo = validarEmail(email);
  const mensagemLimpa = textoObrigatorio(mensagem, 'a mensagem', 4000);
  const env = opcoes.env || process.env;
  const para = env.NAF_EMAIL || 'naf@localhost';
  return enviar({
    para,
    assunto: `Contato pelo site da Calculadora NAF — ${nomeLimpo}`,
    texto: `Nome: ${nomeLimpo}\nE-mail: ${emailLimpo}\n\n${mensagemLimpa}`,
    responderPara: emailLimpo,
  }, opcoes);
}

module.exports = { EmailError, validarEmail, smtpConfigurado, enviar, montarComparativo, enviarComparativo, enviarContato };
