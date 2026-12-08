const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const parametrosIniciais = require('../src/test/fixtures/parametros2026.json');

// Apenas a fronteira com o banco é simulada. O app, os middlewares, as rotas,
// os controladores, as regras de cálculo, BCrypt e JWT são os de produção.
jest.mock('../src/config/prisma', () => ({
  user: { findUnique: jest.fn(), create: jest.fn() },
  profissao: { findMany: jest.fn(), findFirst: jest.fn() },
  parametrosTributarios: { findUnique: jest.fn() },
  calculo: { create: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), deleteMany: jest.fn() },
}));

const prisma = require('../src/config/prisma');
const app = require('../src/app');
const segredoAnterior = process.env.JWT_SECRET;
const segredoTeste = 'chave-publica-exclusiva-da-suite-jest';
const senha = 'senha-exclusiva-de-teste';
const dono = '11111111-1111-4111-8111-111111111111';
const outro = '22222222-2222-4222-8222-222222222222';
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const idOutro = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const data = new Date('2026-12-07T12:00:00Z');
const profissao = { codigo: 'psicologo', nome: 'Psicólogo(a)', utilizaFatorR: true, permiteComparativo: true, anexo: 'III' };
const advogado = { codigo: 'advogado', nome: 'Advogado(a)', utilizaFatorR: false, permiteComparativo: true, anexo: 'IV' };
const entrada = () => ({ profissao: 'psicologo', ano: 2026, rendaMensal: 10000, custosMensais: 1000, folhaPagamento: 2800, proLabore: 2800 });
let usuarios, registros, parametros, hash;

const selecionar = (item, select) => !item ? null : select
  ? Object.fromEntries(Object.keys(select).filter(campo => select[campo]).map(campo => [campo, item[campo]]))
  : { ...item };
const corresponde = (item, where) => Object.entries(where).every(([campo, valor]) => item[campo] === valor);
const autenticado = (method, path, userId = dono) => request(app)[method](path)
  .set('Authorization', `Bearer ${jwt.sign({ id: userId }, segredoTeste, { expiresIn: '1h' })}`);

beforeAll(async () => { hash = await bcrypt.hash(senha, 10); });
beforeEach(() => {
  process.env.JWT_SECRET = segredoTeste;
  usuarios = [dono, outro].map((userId, i) => ({ id: userId, name: `Pessoa ${i}`, email: `pessoa${i}@example.test`, password: hash, createdAt: data }));
  registros = [];
  parametros = structuredClone(parametrosIniciais);
  prisma.user.findUnique.mockImplementation(async ({ where, select }) => selecionar(usuarios.find(u => corresponde(u, where)), select));
  prisma.user.create.mockImplementation(async ({ data: dados, select }) => {
    const usuario = { id: '33333333-3333-4333-8333-333333333333', createdAt: data, ...dados };
    usuarios.push(usuario); return selecionar(usuario, select);
  });
  prisma.profissao.findMany.mockResolvedValue([profissao, advogado]);
  prisma.profissao.findFirst.mockImplementation(async ({ where }) => [profissao, advogado].find(p => p.codigo === where.codigo) ?? null);
  prisma.parametrosTributarios.findUnique.mockImplementation(async ({ where }) => where.ano === 2026
    ? { ano: 2026, dados: parametros, atualizadoEm: data } : null);
  prisma.calculo.create.mockImplementation(async ({ data: dados }) => {
    const registro = structuredClone({ id: registros.length ? idOutro : id, createdAt: data, ...dados });
    registros.push(registro); return registro;
  });
  prisma.calculo.findMany.mockImplementation(async ({ where, select }) => registros.filter(r => corresponde(r, where))
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id)).map(r => selecionar(r, select)));
  prisma.calculo.findFirst.mockImplementation(async ({ where, select }) => selecionar(registros.find(r => corresponde(r, where)), select));
  prisma.calculo.deleteMany.mockImplementation(async ({ where }) => {
    const anteriores = registros.length;
    registros = registros.filter(r => !corresponde(r, where));
    return { count: anteriores - registros.length };
  });
});
afterAll(() => {
  if (segredoAnterior === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = segredoAnterior;
});

function popularHistorico() {
  registros = [dono, outro].map((userId, i) => ({
    id: i ? idOutro : id, userId, tipoProfissao: 'psicologo', ano: 2026, faturamento: 10000,
    custos: 1000, impostoPF: 2795.22, impostoPJ: 908, melhorOpcao: 'Pessoa Jurídica (PJ)',
    economiaMensal: 1887.22, createdAt: data, memoria: { versao: 2, evidencia: 'memória original persistida' },
  }));
}

describe('Saúde, CORS e parâmetros públicos', () => {
  test('GET /health responde 200 sem depender do banco ou de JWT', async () => {
    prisma.user.findUnique.mockRejectedValue(new Error('Banco indisponível'));
    await request(app).get('/health').expect('Content-Type', /json/).expect(200, { status: 'ok' });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  test('OPTIONS permite o preflight do frontend com JSON e Authorization', async () => {
    const res = await request(app).options('/api/simulacoes')
      .set('Origin', 'http://localhost:5173').set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type').expect(204);
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.headers['access-control-allow-methods']).toContain('POST');
    expect(res.headers['access-control-allow-headers']).toBe('authorization,content-type');
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  test('GET /api/profissoes entrega o catálogo e distingue uso do Fator R', async () => {
    const res = await request(app).get('/api/profissoes').expect(200).expect('Cache-Control', 'no-store');
    expect(res.body).toEqual([profissao, advogado]);
    expect(prisma.profissao.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { ativo: true } }));
  });

  test('GET /api/profissoes trata indisponibilidade sem expor detalhes internos', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    prisma.profissao.findMany.mockRejectedValue(new Error('postgres://detalhe-interno'));
    const res = await request(app).get('/api/profissoes').expect(503).expect('Content-Type', /json/);
    expect(res.body.error).toEqual(expect.any(String));
    expect(res.text).not.toContain('postgres://');
    expect(log).toHaveBeenCalled();
  });

  test('GET /api/parametros retorna os parâmetros do ano consultado', async () => {
    const res = await request(app).get('/api/parametros?ano=2026').expect(200).expect('Cache-Control', 'no-store');
    expect(res.body).toEqual({ ...parametros, ano: 2026, atualizadoEm: data.toISOString() });
    expect(prisma.parametrosTributarios.findUnique).toHaveBeenCalledWith({ where: { ano: 2026 } });
  });

  test.each(['', '?ano=abc', '?ano=2026&ano=2027'])('GET /api/parametros%s rejeita ano ausente ou malformado', async query => {
    await request(app).get('/api/parametros' + query).expect(400);
    expect(prisma.parametrosTributarios.findUnique).not.toHaveBeenCalled();
  });

  test('GET /api/parametros retorna 404 quando o ano não está cadastrado', async () => {
    const res = await request(app).get('/api/parametros?ano=2025').expect(404);
    expect(res.body.error).toContain('2025');
  });
});

describe('Autenticação pelo app completo', () => {
  test('POST /auth/register grava hash BCrypt e retorna somente dados públicos', async () => {
    const res = await request(app).post('/auth/register').send({ name: 'Nova Pessoa', email: 'nova@example.test', password: senha }).expect(201);
    expect(res.body.user).toEqual({ id: usuarios[2].id, name: 'Nova Pessoa', email: 'nova@example.test', createdAt: data.toISOString() });
    const salvo = prisma.user.create.mock.calls[0][0].data;
    expect(salvo.password).not.toBe(senha);
    expect(await bcrypt.compare(senha, salvo.password)).toBe(true);
    expect(res.body.user).not.toHaveProperty('password');
  });

  test('POST /auth/register rejeita cadastro incompleto sem gravar', async () => {
    await request(app).post('/auth/register').send({ email: 'nova@example.test' }).expect(400);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  test('POST /auth/login emite JWT que autentica GET /auth/me', async () => {
    const login = await request(app).post('/auth/login').send({ email: usuarios[0].email, password: senha }).expect(200);
    expect(jwt.verify(login.body.token, segredoTeste).id).toBe(dono);
    const perfil = await request(app).get('/auth/me').set('Authorization', `Bearer ${login.body.token}`).expect(200);
    expect(perfil.body.user).toEqual({ id: dono, name: usuarios[0].name, email: usuarios[0].email });
    expect(login.body.user).not.toHaveProperty('password');
  });

  test('POST /auth/login recusa senha incorreta sem emitir token', async () => {
    const res = await request(app).post('/auth/login').send({ email: usuarios[0].email, password: 'senha-incorreta' }).expect(401);
    expect(res.body).not.toHaveProperty('token');
  });

  test.each([
    ['get', '/auth/me'], ['post', '/api/simulacoes'], ['get', '/api/simulacoes'],
    ['get', `/api/simulacoes/${id}`], ['delete', `/api/simulacoes/${id}`],
  ])('%s %s exige JWT antes de acessar dados privados', async (metodo, rota) => {
    await request(app)[metodo](rota).expect(401);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    for (const consulta of Object.values(prisma.calculo)) expect(consulta).not.toHaveBeenCalled();
  });

  test('JWT válido de conta removida não libera o histórico', async () => {
    usuarios = usuarios.filter(u => u.id !== dono);
    await autenticado('get', '/api/simulacoes').expect(401);
    expect(prisma.calculo.findMany).not.toHaveBeenCalled();
  });
});

describe('Simulação e histórico', () => {
  test('POST /api/simulacoes calcula valores reais, ignora resultados forjados e persiste a memória', async () => {
    const res = await autenticado('post', '/api/simulacoes')
      .send({ ...entrada(), userId: outro, impostoPF: 0, impostoPJ: 0, memoria: { forjada: true } })
      .expect(201).expect('Location', `/api/simulacoes/${id}`).expect('Cache-Control', 'private, no-store');
    expect(res.body.simulacao).toMatchObject({ id, impostoPF: 2795.22, impostoPJ: 908, economiaMensal: 1887.22 });
    expect(res.body.simulacao).not.toHaveProperty('userId');
    expect(res.body.memoria.fatorR).toMatchObject({ fatorR: .28, anexo: 'III' });
    expect(res.body.memoria.pf.consumo.cbs).toMatchObject({ valorApurado: 36, valorDispensado: 36, valorDevido: 0 });
    expect(res.body.memoria).toEqual(registros[0].memoria);
    expect(registros[0].userId).toBe(dono);
    expect(prisma.calculo.create).toHaveBeenCalledTimes(1);
  });

  test.each([{ rendaMensal: -1 }, { folhaPagamento: undefined }])('POST recusa entrada inválida %j sem persistir', async invalida => {
    await autenticado('post', '/api/simulacoes').send({ ...entrada(), ...invalida }).expect(400);
    expect(prisma.calculo.create).not.toHaveBeenCalled();
  });

  test('JSON malformado usa o middleware real e retorna 400 em JSON', async () => {
    const res = await autenticado('post', '/api/simulacoes').set('Content-Type', 'application/json').send('{"ano":').expect(400).expect('Content-Type', /json/);
    expect(res.body).toEqual({ error: 'Envie um objeto JSON válido.' });
    expect(prisma.calculo.create).not.toHaveBeenCalled();
  });

  test('corpo acima do limite do Express retorna 413 sem executar o cálculo', async () => {
    await autenticado('post', '/api/simulacoes').send({ texto: 'x'.repeat(110 * 1024) }).expect(413).expect('Content-Type', /json/);
    expect(prisma.calculo.create).not.toHaveBeenCalled();
  });

  test('falha ao salvar retorna 503 sem indicar sucesso nem vazar dados do banco', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    prisma.calculo.create.mockRejectedValue(new Error('postgres://detalhe-interno'));
    const res = await autenticado('post', '/api/simulacoes').send(entrada()).expect(503);
    expect(res.headers).not.toHaveProperty('location');
    expect(res.text).not.toContain('postgres://');
    expect(registros).toHaveLength(0);
  });

  test('GET /api/simulacoes limita a consulta à conta do JWT, mesmo com outro userId na query', async () => {
    popularHistorico();
    const res = await autenticado('get', `/api/simulacoes?userId=${outro}`).expect(200).expect('Cache-Control', 'private, no-store');
    expect(res.body.map(r => r.id)).toEqual([id]);
    expect(res.body[0]).not.toHaveProperty('userId');
    expect(prisma.calculo.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: dono }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }));
  });

  test('GET /api/simulacoes/:id retorna a memória salva sem consultar parâmetros atuais', async () => {
    popularHistorico();
    const res = await autenticado('get', `/api/simulacoes/${id}`).expect(200);
    expect(res.body.memoria).toEqual(registros[0].memoria);
    expect(prisma.parametrosTributarios.findUnique).not.toHaveBeenCalled();
    expect(prisma.calculo.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id, userId: dono } }));
  });

  test('GET de simulação de outra conta responde 404 sem expor seu conteúdo', async () => {
    popularHistorico();
    const res = await autenticado('get', `/api/simulacoes/${idOutro}`).expect(404);
    expect(res.body).toEqual({ error: 'Simulação não encontrada.' });
    expect(prisma.calculo.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: idOutro, userId: dono } }));
  });

  test('GET com identificador inválido responde 400 sem consultar simulações', async () => {
    await autenticado('get', '/api/simulacoes/id-invalido').expect(400);
    expect(prisma.calculo.findFirst).not.toHaveBeenCalled();
  });

  test('DELETE /api/simulacoes/:id remove a simulação própria e consulta posterior retorna 404', async () => {
    popularHistorico();
    const res = await autenticado('delete', `/api/simulacoes/${id}`).expect(204);
    expect(res.text).toBe('');
    expect(prisma.calculo.deleteMany).toHaveBeenCalledWith({ where: { id, userId: dono } });
    expect(registros.map(r => r.id)).toEqual([idOutro]);
    await autenticado('get', `/api/simulacoes/${id}`).expect(404);
  });

  test('DELETE não remove simulação de outra conta', async () => {
    popularHistorico();
    await autenticado('delete', `/api/simulacoes/${idOutro}`).expect(404);
    expect(prisma.calculo.deleteMany).toHaveBeenCalledWith({ where: { id: idOutro, userId: dono } });
    expect(registros).toHaveLength(2);
  });
});
