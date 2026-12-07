-- Acrescenta parâmetros sem sobrescrever alíquotas já administradas.
UPDATE "parametros_tributarios"
SET "dados" = "dados" || $novos$
{
  "previdencia": {
    "piso": 1621,
    "teto": 8475.55,
    "aliquotaAutonomo": 0.2,
    "aliquotaComplemento": 0.2,
    "aliquotaPatronalAnexoIV": 0.2
  },
  "consumo": {
    "ano": 2026,
    "cbs": 0.009,
    "ibs": 0.001,
    "naoIncideSimples": true,
    "dispensaObrigacoesCumpridas": true,
    "limiteNanoempreendedorAnual": 40500,
    "mesesAno": 12,
    "reducaoPadrao": 0,
    "reducoesPorProfissao": {
      "psicologo": 0.6,
      "medico": 0.6,
      "dentista": 0.6,
      "arquiteto": 0.3,
      "advogado": 0.3
    }
  },
  "observacoes": [
    "Cenário de profissional autônomo atendendo pessoas físicas, sem outros vínculos, dependentes ou deduções; custos informados são despesas dedutíveis de Livro Caixa.",
    "PJ optante pelo Simples Nacional; pró-labore separado da folha do Fator R. No Anexo IV, calcula CPP sobre o pró-labore do titular, sem empregados.",
    "CBS/IBS de 2026: aplica reduções profissionais e a condição de dispensa informada; Simples Nacional não sofre incidência das alíquotas de teste.",
    "Projeção de receita constante para enquadramento anual de PF; não calcula ISS municipal de autônomo, créditos de CBS/IBS, retenções de terceiros, início de atividade ou tributação anual de altas rendas."
  ]
}
$novos$::jsonb
WHERE "ano" = 2026;

UPDATE "parametros_tributarios"
SET "dados" = jsonb_set("dados", '{fontes}', COALESCE("dados"->'fontes', '[]'::jsonb) || $fontes$["https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm","https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal","https://normas.receita.fazenda.gov.br/sijut2consulta/anexoOutros.action?idArquivoBinario=61499","https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2025/dezembro/comunicado-conjunto/"]$fontes$::jsonb)
WHERE "ano" = 2026;
