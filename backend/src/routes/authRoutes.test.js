const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const secret = process.env.JWT_SECRET || 'fallback_secret';
const password = 'senha-de-teste';
const userId = 'e4c9ec80-9307-43d0-8b2a-55d823117195';
const createdUserId = '12d99ef9-cf4e-42c9-aab5-4b028c923b86';
const createdAt = new Date('2026-01-01T00:00:00.000Z');
const publicUser = { id: userId, name: 'Pessoa Teste', email: 'teste@example.com' };
let users;
let queries;
let passwordHash;
let server;
let baseUrl;

function selectUser(user, select) {
  if (!user) return null;
  if (!select) return { ...user };
  return Object.fromEntries(Object.keys(select).filter((key) => select[key]).map((key) => [key, user[key]]));
}

// Apenas a persistência é simulada; rotas, controladores, serviço, BCrypt e JWT são reais.
const prisma = {
  user: {
    findUnique: async ({ where, select }) => {
      queries += 1;
      const user = users.find((candidate) => Object.entries(where).every(([key, value]) => candidate[key] === value));
      return selectUser(user, select);
    },
    create: async ({ data, select }) => {
      const user = { id: createdUserId, createdAt, ...data };
      users.push(user);
      return selectUser(user, select);
    }
  }
};
require.cache[require.resolve('../config/prisma')] = { exports: prisma };
const authRoutes = require('./authRoutes');

before(async () => {
  passwordHash = await bcrypt.hash(password, 10);
  const app = express();
  app.use(express.json());
  app.use('/auth', authRoutes);
  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  users = [{ ...publicUser, password: passwordHash, createdAt }];
  queries = 0;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
});

async function request(method, path, body, token) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token !== undefined) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(5000)
  });
  assert.match(response.headers.get('content-type'), /^application\/json/);
  return { status: response.status, body: await response.json() };
}

test('cadastro retorna 201 e dados públicos, persistindo apenas o hash da senha', async () => {
  const input = { name: 'Nova Pessoa', email: 'nova@example.com', password };
  const result = await request('POST', '/auth/register', input);

  assert.deepEqual(result, {
    status: 201,
    body: {
      message: 'Usuário cadastrado com sucesso!',
      user: { id: createdUserId, name: input.name, email: input.email, createdAt: createdAt.toISOString() }
    }
  });
  const storedUser = users.find((user) => user.email === input.email);
  assert.notEqual(storedUser.password, password);
  assert.equal(bcrypt.getRounds(storedUser.password), 10);
  assert.equal(await bcrypt.compare(password, storedUser.password), true);
});

test('cadastro rejeita cada campo obrigatório ausente sem consultar ou alterar o banco', async () => {
  for (const field of ['name', 'email', 'password']) {
    const input = { name: 'Nova Pessoa', email: 'nova@example.com', password };
    delete input[field];
    assert.deepEqual(await request('POST', '/auth/register', input), {
      status: 400,
      body: { error: 'Todos os campos (name, email, password) são obrigatórios.' }
    });
  }
  assert.equal(queries, 0);
  assert.equal(users.length, 1);
});

test('cadastro de e-mail existente mantém resposta 400 e não cria outra conta', async () => {
  const result = await request('POST', '/auth/register', { ...publicUser, password });
  assert.deepEqual(result, { status: 400, body: { error: 'Este e-mail já está cadastrado.' } });
  assert.equal(users.length, 1);
  assert.equal(users[0].password, passwordHash);
});

test('login retorna JWT válido por um dia e permite consultar o próprio perfil sem expor a senha', async () => {
  const result = await request('POST', '/auth/login', { email: publicUser.email, password });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, {
    message: 'Login realizado com sucesso!',
    token: result.body.token,
    user: publicUser
  });
  const payload = jwt.verify(result.body.token, secret);
  assert.equal(payload.id, userId);
  assert.equal(payload.exp - payload.iat, 24 * 60 * 60);

  const profile = await request('GET', '/auth/me', undefined, result.body.token);
  assert.deepEqual(profile, {
    status: 200,
    body: { message: 'Você está autenticado!', user: publicUser }
  });
});

test('login rejeita campos obrigatórios ausentes com 400 antes de consultar o banco', async () => {
  for (const input of [{ email: publicUser.email }, { password }]) {
    assert.deepEqual(await request('POST', '/auth/login', input), {
      status: 400,
      body: { error: 'E-mail e senha são obrigatórios.' }
    });
  }
  assert.equal(queries, 0);
});

test('e-mail desconhecido e senha incorreta mantêm a mesma resposta 401', async () => {
  for (const input of [
    { email: 'inexistente@example.com', password },
    { email: publicUser.email, password: 'senha-incorreta' }
  ]) {
    assert.deepEqual(await request('POST', '/auth/login', input), {
      status: 401,
      body: { error: 'Credenciais inválidas.' }
    });
  }
});

test('perfil exige token válido de uma conta existente', async () => {
  assert.deepEqual(await request('GET', '/auth/me'), {
    status: 401,
    body: { error: 'Token de acesso não fornecido.' }
  });
  assert.deepEqual(await request('GET', '/auth/me', undefined, 'invalid-token'), {
    status: 401,
    body: { error: 'Token inválido ou expirado.' }
  });
  assert.equal(queries, 0);

  const token = jwt.sign({ id: 'conta-excluida' }, secret, { expiresIn: '1h' });
  assert.deepEqual(await request('GET', '/auth/me', undefined, token), {
    status: 401,
    body: { error: 'Sua sessão não é mais válida. Entre novamente para continuar.' }
  });
});

test('falhas de consulta mantêm erros genéricos no cadastro/login e 503 na validação da sessão', async (t) => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(prisma.user, 'findUnique', async () => { throw new Error('Detalhe interno do banco'); });

  assert.deepEqual(await request('POST', '/auth/register', { ...publicUser, password }), {
    status: 500,
    body: { error: 'Erro interno do servidor ao criar usuário.' }
  });
  assert.deepEqual(await request('POST', '/auth/login', { email: publicUser.email, password }), {
    status: 500,
    body: { error: 'Erro interno do servidor ao realizar login.' }
  });
  const token = jwt.sign({ id: userId }, secret, { expiresIn: '1h' });
  assert.deepEqual(await request('GET', '/auth/me', undefined, token), {
    status: 503,
    body: { error: 'Não foi possível validar a sessão. Tente novamente em instantes.' }
  });
});

test('falha ao persistir o cadastro retorna 500 sem expor detalhes internos', async (t) => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(prisma.user, 'create', async () => { throw new Error('Detalhe interno do banco'); });

  assert.deepEqual(await request('POST', '/auth/register', { name: 'Nova Pessoa', email: 'nova@example.com', password }), {
    status: 500,
    body: { error: 'Erro interno do servidor ao criar usuário.' }
  });
  assert.equal(users.length, 1);
});

test('falha ao carregar o perfil depois da validação da sessão recebe resposta HTTP', async (t) => {
  t.mock.method(console, 'error', () => {});
  const findUnique = prisma.user.findUnique;
  let calls = 0;
  t.mock.method(prisma.user, 'findUnique', async (query) => {
    calls += 1;
    if (calls === 2) throw new Error('Detalhe interno do banco');
    return findUnique(query);
  });

  const token = jwt.sign({ id: userId }, secret, { expiresIn: '1h' });
  assert.deepEqual(await request('GET', '/auth/me', undefined, token), {
    status: 500,
    body: { error: 'Erro interno do servidor ao consultar usuário.' }
  });
});
