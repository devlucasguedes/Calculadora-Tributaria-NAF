const ref = nome => ({ $ref: `#/components/schemas/${nome}` });
const objeto = (properties, required = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}) });
const lista = items => ({ type: 'array', items });
const texto = { type: 'string' };
const numero = { type: 'number' };
const valor = { type: 'number', minimum: 0 };
const taxa = { type: 'number', minimum: 0, maximum: 1, description: 'Fração decimal: 0.28 significa 28%.' };
const booleano = { type: 'boolean' };
const ano = { type: 'integer', minimum: 1900, maximum: 9999, example: 2026 };
const data = { type: 'string', format: 'date-time' };
const uuid = { type: 'string', format: 'uuid' };
const dinheiroNumero = { type: 'number', minimum: 0, maximum: 1000000000, multipleOf: 0.01 };
const dinheiroTexto = { type: 'string', pattern: '^\\d+(\\.\\d{1,2})?$', example: '10000.00' };
const opcional = description => ({ anyOf: [{ ...dinheiroNumero, nullable: true }, dinheiroTexto], description });

const irpf = objeto({
  base: valor, aliquota: taxa, parcelaDedutivel: valor, deducaoAplicada: valor,
  impostoTabela: valor, reducao: valor, imposto: valor, saldoAntesReducao: numero,
});
const comparativo = objeto({
  equivalente: booleano, economiaMensal: valor, melhorOpcao: texto,
  siglaVencedora: { type: 'string', nullable: true, enum: ['PF', 'PJ', null] },
  rendaLiquidaPF: numero, rendaLiquidaPJ: numero,
});
const memoria = objeto({
  versao: { type: 'integer', example: 2 }, ano, entrada: ref('EntradaNormalizada'),
  parametrosAtualizadosEm: data, comparativo, pf: ref('MemoriaPF'), pj: ref('MemoriaPJ'),
  fatorR: ref('FatorR'), hipoteses: lista(texto), fontes: lista({ type: 'string', format: 'uri' }),
});
const registro = objeto({
  id: uuid, tipoProfissao: { ...texto, example: 'psicologo' }, faturamento: valor,
  custos: { ...numero, nullable: true }, impostoPF: { ...valor, description: 'Total PF persistido; no modelo v2 inclui INSS, IRPF e CBS/IBS devidos.' },
  impostoPJ: { ...valor, description: 'Total PJ persistido; no modelo v2 inclui tributos da empresa e do titular.' },
  melhorOpcao: { ...texto, example: 'Pessoa Jurídica (PJ)' }, economiaMensal: valor, createdAt: data,
  ano: { ...ano, nullable: true }, memoria: ref('MemoriaSalva'),
}, ['id', 'tipoProfissao', 'faturamento', 'custos', 'impostoPF', 'impostoPJ', 'melhorOpcao', 'economiaMensal', 'createdAt', 'ano', 'memoria']);

module.exports = {
  Erro: objeto({ error: { ...texto, example: 'Token de acesso não fornecido.' } }, ['error']),
  EnvioEmail: objeto({ email: { type: 'string', format: 'email', example: 'pessoa@example.com' } }, ['email']),
  ContatoNaf: objeto({ nome: { ...texto, maxLength: 120, example: 'Pessoa Exemplo' }, email: { type: 'string', format: 'email', example: 'pessoa@example.com' }, mensagem: { ...texto, maxLength: 4000, example: 'Gostaria de agendar um atendimento.' } }, ['nome', 'email', 'mensagem']),
  ResultadoEnvio: objeto({ message: texto, enviado: booleano, modo: { type: 'string', enum: ['smtp', 'simulado'] } }, ['message', 'enviado', 'modo']),
  Usuario: objeto({ id: uuid, name: { ...texto, example: 'Pessoa Exemplo' }, email: { type: 'string', format: 'email', example: 'pessoa@example.com' } }, ['id', 'name', 'email']),
  UsuarioCadastrado: { allOf: [ref('Usuario'), objeto({ createdAt: data }, ['createdAt'])] },
  Cadastro: objeto({ name: { ...texto, minLength: 1 }, email: { type: 'string', format: 'email' }, password: { type: 'string', format: 'password', minLength: 1 } }, ['name', 'email', 'password']),
  Login: objeto({ email: { type: 'string', format: 'email' }, password: { type: 'string', format: 'password', minLength: 1 } }, ['email', 'password']),
  Profissao: objeto({
    codigo: { ...texto, example: 'psicologo' }, nome: { ...texto, example: 'Psicólogo(a)' },
    utilizaFatorR: booleano, permiteComparativo: booleano,
    anexo: { ...texto, description: 'Anexo cadastrado; o Fator R pode selecionar III ou V no cálculo.' },
  }, ['codigo', 'nome', 'utilizaFatorR', 'permiteComparativo', 'anexo']),
  Faixa: objeto({ ate: { ...numero, nullable: true, description: 'Limite superior; null representa a última faixa sem teto do IRPF.' }, aliquota: taxa, parcelaDeduzir: valor }, ['ate', 'aliquota', 'parcelaDeduzir']),
  Parametros: objeto({
    ano, atualizadoEm: data, limiteRendaMensal: valor,
    pf: objeto({
      descontoSimplificadoMensal: valor, deducaoDependente: valor, faixas: lista(ref('Faixa')),
      reducaoMensal: objeto({ isencaoAte: valor, reducaoMaxima: valor, parcialAte: valor, parcela: valor, coeficiente: taxa }),
    }),
    pj: objeto({
      salarioMinimo: valor, aliquotaInss: taxa, percentualProLabore: taxa,
      mesesHistorico: { type: 'integer', minimum: 1 }, limiteReceita12Meses: valor,
      fatorR: objeto({ limite: taxa, folhaZero: taxa }),
      anexos: objeto({ III: lista(ref('Faixa')), IV: lista(ref('Faixa')), V: lista(ref('Faixa')) }),
    }),
    previdencia: objeto({ piso: valor, teto: valor, aliquotaAutonomo: taxa, aliquotaComplemento: taxa, aliquotaPatronalAnexoIV: taxa }),
    consumo: objeto({
      ano, cbs: taxa, ibs: taxa, naoIncideSimples: booleano, dispensaObrigacoesCumpridas: booleano,
      limiteNanoempreendedorAnual: valor, mesesAno: { type: 'integer', minimum: 1 }, reducaoPadrao: taxa,
      reducoesPorProfissao: { type: 'object', additionalProperties: taxa },
    }),
    fontes: lista({ type: 'string', format: 'uri' }), observacoes: lista(texto),
  }, ['ano', 'atualizadoEm', 'limiteRendaMensal', 'pf', 'pj']),
  DinheiroEntrada: { oneOf: [dinheiroNumero, dinheiroTexto], description: 'Reais, não negativos, até duas casas decimais e no máximo 1 bilhão. A renda também respeita o limite do ano. Use ponto decimal, sem separador de milhar.' },
  AnoEntrada: { oneOf: [ano, { type: 'string', pattern: '^(19|[2-9]\\d)\\d{2}$', example: '2026' }] },
  MesHistorico: objeto({ receita: ref('DinheiroEntrada'), folha: ref('DinheiroEntrada') }, ['receita', 'folha']),
  NovaSimulacao: objeto({
    profissao: { ...texto, minLength: 1, example: 'psicologo', description: 'Código retornado por GET /api/profissoes. O catálogo é mantido no banco.' },
    ano: ref('AnoEntrada'), rendaMensal: ref('DinheiroEntrada'), custosMensais: ref('DinheiroEntrada'),
    folhaPagamento: opcional('Obrigatória para profissões com Fator R, inclusive se zero. Para as demais, pode ser omitida.'),
    proLabore: opcional('Omitido ou null: usa a folha; sem ambos, usa a estimativa do ano. Não pode superar a folha. No Anexo IV, folha informada e pró-labore devem coincidir.'),
    modoFatorR: { type: 'string', enum: ['previsao', 'historico'], default: 'previsao', description: 'Histórico somente para profissões com Fator R; previsão repete renda/folha mensais.' },
    historico: { ...lista(ref('MesHistorico')), description: 'Obrigatório no modo historico, com pj.mesesHistorico meses anteriores (inicialmente 12), excluindo o mês atual. Não deve ser enviado no modo previsao. Receita acumulada deve ser positiva e respeitar o limite parametrizado.' },
    cumpreObrigacoesAcessorias: { type: 'boolean', default: true, description: 'Considera obrigações de CBS/IBS cumpridas ou ainda não exigíveis. False usa o cenário sem dispensa; não altera a não incidência no Simples.' },
  }, ['profissao', 'ano', 'rendaMensal', 'custosMensais']),
  EntradaNormalizada: objeto({
    profissao: texto, profissaoNome: texto, ano, rendaMensal: valor, custosMensais: valor,
    folhaPagamento: { ...numero, nullable: true }, proLabore: { ...numero, nullable: true },
    cumpreObrigacoesAcessorias: booleano, modoFatorR: { type: 'string', nullable: true },
    historico: { ...lista(objeto({ receita: valor, folha: valor })), nullable: true },
  }),
  TributoConsumo: objeto({ aliquotaTransicao: taxa, aliquotaAplicada: taxa, base: valor, valorApurado: valor, valorDispensado: valor, valorDevido: valor }),
  Consumo: objeto({
    regime: { type: 'string', enum: ['PF', 'PJ'] }, receitaAnualProjetada: valor, reducaoAliquota: taxa,
    cumpreObrigacoesAcessorias: booleano, hipoteseReducao: texto, situacao: texto, motivo: texto,
    cbs: ref('TributoConsumo'), ibs: ref('TributoConsumo'), total: valor,
  }),
  MemoriaPF: { allOf: [irpf, objeto({ inss: valor, baseInss: valor, aliquotaInss: taxa, total: valor, rendaLiquida: numero, consumo: ref('Consumo') })] },
  MemoriaPJ: objeto({
    simples: valor, aliquota: taxa, aliquotaNominal: taxa, parcelaDeduzir: valor, anexo: texto,
    salarioBase: valor, baseInss: valor, inss: valor, aliquotaInss: taxa,
    complementoInss: valor, baseComplementoInss: valor, aliquotaComplementoInss: taxa,
    irProLabore: irpf, irrfProLabore: valor, cpp: valor, aliquotaCpp: taxa,
    total: valor, rendaLiquida: numero, consumo: ref('Consumo'), proLaboreInformado: booleano,
    percentualProLabore: taxa, salarioMinimo: valor, tetoInss: valor, receita12Meses: valor,
  }),
  FatorR: objeto({
    ano, limiteFatorR: taxa, mesesHistorico: { type: 'integer' }, receita12Meses: valor, folha12Meses: valor,
    fatorR: valor, anexo: { type: 'string', enum: ['III', 'V'] }, faixa: { type: 'integer' },
    aliquotaNominal: taxa, aliquotaEfetiva: taxa, parcelaDeduzir: valor, simples: valor, folhaZerada: booleano,
    modo: { type: 'string', enum: ['previsao', 'historico'] }, faturamentoMensal: valor, folhaMensal: valor, folhaMensalReferencia: valor,
  }),
  MemoriaCompleta: { ...memoria, required: ['versao', 'ano', 'entrada', 'comparativo', 'pf', 'pj'], description: 'Versão 2. IRPF isolado em pf.imposto; total de tributos PF em pf.total. PJ inclui empresa e titular. Fator R só aparece quando aplicável. As alíquotas são frações decimais.' },
  MemoriaSalva: { ...memoria, nullable: true, description: 'Snapshot persistido, nunca recalculado. Registros antigos podem conter memória da versão anterior (campos parciais, sem versao) ou null.' },
  Simulacao: registro,
  CalculoLegado: { allOf: [ref('Simulacao'), objeto({ userId: uuid }, ['userId'])] },
  PontoEquilibrio: objeto({
    ano, rendaSimulada: valor, custosFixos: valor, profissao: texto, folhaFixa: { ...numero, nullable: true },
    rendaMinima: valor, rendaMaxima: valor, pontosEquilibrio: lista(numero),
    faixasPJ: lista(objeto({ de: numero, ate: numero }, ['de', 'ate'])),
    pontos: lista(objeto({ renda: numero, impostoPF: numero, impostoPJ: numero, economiaMensal: numero, melhorOpcao: texto, equivalente: booleano })),
  }),
  ResultadoSimulacao: objeto({ simulacao: ref('Simulacao'), memoria: ref('MemoriaCompleta'), pontoEquilibrio: ref('PontoEquilibrio') }, ['simulacao', 'memoria', 'pontoEquilibrio']),
  EntradaLegada: objeto({
    tipoProfissao: { ...texto, example: 'advogado' },
    faturamento: { anyOf: [valor, { type: 'string', minLength: 1 }], description: 'Número ou string convertível em número finito, não negativo e até o limite mensal do ano.' },
    custos: { anyOf: [valor, { type: 'string', minLength: 1 }], description: 'Número ou string convertível em número finito não negativo. Padrão: 0.' },
    ano: ref('AnoEntrada'),
  }, ['tipoProfissao', 'faturamento']),
};
