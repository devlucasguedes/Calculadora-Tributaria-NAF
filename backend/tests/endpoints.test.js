const request = require('supertest');
const jwt = require('jsonwebtoken');
const parametrosIniciais = require('../src/test/fixtures/parametros2026.json');

// Apenas a fronteira com o banco é simulada. O app, os middlewares, as rotas,
// os controladores, as regras de cálculo e JWT são os de produção.
jest.mock('../src/config/prisma', () => ({
  user: { findUnique: jest.fn() },
  profissao: { findMany: jest.fn(), findFirst: jest.fn() },
  parametroTributario: { findUnique: jest.fn() },
  simulacao: { create: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), deleteMany: jest.fn(), count: jest.fn() },
}));

const prisma = require('../src/config/prisma');
const app = require('../src/app');
const segredoAnterior = process.env.JWT_SECRET;
const segredoTeste = 'chave-publica-exclusiva-da-suite-jest';
const dono = '11111111-1111-4111-8111-111111111111';
const outro = '22222222-2222-4222-8222-222222222222';
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const idOutro = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const data = new Date('2026-12-07T12:00:00Z');
const profissao = { codigo: 'psicologo', nome: 'Psicólogo(a)', utilizaFatorR: true, permiteComparativo: true, anexo: 'III' };
const advogado = { codigo: 'advogado', nome: 'Advogado(a)', utilizaFatorR: false, permiteComparativo: true, anexo: 'IV' };
const entrada = () => ({ profissao: 'psicologo', ano: 2026, rendaMensal: 10000, custosMensais: 1000, folhaPagamento: 2800, proLabore: 2800 });
let registros, parametros;

const selecionar = (item, select) => !item ? null : select
  ? Object.fromEntries(Object.keys(select).filter(campo => select[campo]).map(campo => [campo, item[campo]]))
  : { ...item };
const corresponde = (item, where) => Object.entries(where).every(([campo, valor]) => item[campo] === valor);
const autenticado = (method, path, userId = dono) => request(app)[method](path)
  .set('Authorization', `Bearer ${jwt.sign({ id: userId }, segredoTeste, { expiresIn: '1h' })}`);

beforeEach(() => {
  process.env.JWT_SECRET = segredoTeste;
  registros = [];
  parametros = structuredClone(parametrosIniciais);
  prisma.user.findUnique.mockImplementation(async ({ where }) => where.id === dono ? { id: dono } : null);
  prisma.profissao.findMany.mockResolvedValue([profissao, advogado]);
  prisma.profissao.findFirst.mockImplementation(async ({ where }) => [profissao, advogado].find(p => p.codigo === where.codigo) ?? null);
  prisma.parametroTributario.findUnique.mockImplementation(async ({ where }) => where.ano === 2026
    ? { ano: 2026, dados: parametros, atualizadoEm: data } : null);
  prisma.simulacao.create.mockImplementation(async ({ data: dados }) => {
    const registro = structuredClone({ id: registros.length ? idOutro : id, createdAt: data, ...dados });
    registros.push(registro); return registro;
  });
  prisma.simulacao.count.mockImplementation(async ({ where }) => registros.filter(r => corresponde(r, where)).length);
  prisma.simulacao.findMany.mockImplementation(async ({ where, select }) => registros.filter(r => corresponde(r, where))
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id)).map(r => selecionar(r, select)));
  prisma.simulacao.findFirst.mockImplementation(async ({ where, select }) => selecionar(registros.find(r => corresponde(r, where)), select));
  prisma.simulacao.deleteMany.mockImplementation(async ({ where }) => {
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

describe('Endpoints do backend', () => {
  test('GET /health responde 200 sem depender do banco ou de JWT', async () => {
    prisma.user.findUnique.mockRejectedValue(new Error('Banco indisponível'));
    await request(app).get('/health').expect('Content-Type', /json/).expect(200, { status: 'ok' });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  test('GET /api/profissoes entrega o catálogo e distingue uso do Fator R', async () => {
    const res = await request(app).get('/api/profissoes').expect(200).expect('Cache-Control', 'no-store');
    expect(res.body).toEqual([profissao, advogado]);
    expect(prisma.profissao.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { ativo: true } }));
  });

  test('GET /api/parametros retorna os parâmetros do ano consultado', async () => {
    const res = await request(app).get('/api/parametros?ano=2026').expect(200).expect('Cache-Control', 'no-store');
    expect(res.body).toEqual({ ...parametros, ano: 2026, atualizadoEm: data.toISOString() });
    expect(prisma.parametroTributario.findUnique).toHaveBeenCalledWith({ where: { ano: 2026 } });
  });

  test('POST /api/simulacoes exige autenticação antes de acessar o banco', async () => {
    await request(app).post('/api/simulacoes').expect(401);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.simulacao.create).not.toHaveBeenCalled();
  });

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
    expect(prisma.simulacao.create).toHaveBeenCalledTimes(1);
  });

  test('GET /api/simulacoes limita a consulta à conta do JWT, mesmo com outro userId na query', async () => {
    popularHistorico();
    const res = await autenticado('get', `/api/simulacoes?userId=${outro}`).expect(200).expect('Cache-Control', 'private, no-store');
    expect(res.body.map(r => r.id)).toEqual([id]);
    expect(res.body[0]).not.toHaveProperty('userId');
    expect(prisma.simulacao.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: dono }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }));
  });

  test('GET /api/simulacoes/:id retorna a memória salva sem consultar parâmetros atuais', async () => {
    popularHistorico();
    const res = await autenticado('get', `/api/simulacoes/${id}`).expect(200);
    expect(res.body.memoria).toEqual(registros[0].memoria);
    expect(prisma.parametroTributario.findUnique).not.toHaveBeenCalled();
    expect(prisma.simulacao.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id, userId: dono } }));
  });

  test('DELETE /api/simulacoes/:id remove a simulação própria e consulta posterior retorna 404', async () => {
    popularHistorico();
    const res = await autenticado('delete', `/api/simulacoes/${id}`).expect(204);
    expect(res.text).toBe('');
    expect(prisma.simulacao.deleteMany).toHaveBeenCalledWith({ where: { id, userId: dono } });
    expect(registros.map(r => r.id)).toEqual([idOutro]);
    await autenticado('get', `/api/simulacoes/${id}`).expect(404);
  });
});
