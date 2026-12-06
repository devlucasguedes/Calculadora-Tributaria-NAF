CREATE TABLE "parametros_tributarios" (
  "ano" INTEGER NOT NULL PRIMARY KEY CHECK ("ano" BETWEEN 1900 AND 9999),
  "dados" JSONB NOT NULL CHECK (jsonb_typeof("dados") = 'object'),
  "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Mantém a revisão também em atualizações feitas diretamente por SQL.
CREATE FUNCTION atualizar_parametros_timestamp() RETURNS trigger AS $funcao$
BEGIN
  NEW."atualizadoEm" = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$funcao$ LANGUAGE plpgsql;
CREATE TRIGGER parametros_atualizados BEFORE UPDATE ON "parametros_tributarios"
FOR EACH ROW EXECUTE FUNCTION atualizar_parametros_timestamp();

ALTER TABLE "calculos" ADD COLUMN "ano" INTEGER, ADD COLUMN "memoria" JSONB;

-- Carga inicial executada uma única vez; atualizações posteriores são feitas no banco.
INSERT INTO "parametros_tributarios" ("ano", "dados") VALUES (2026, $parametros$
{
  "limiteRendaMensal": 15000,
  "pf": {
    "descontoSimplificadoMensal": 607.2,
    "deducaoDependente": 189.59,
    "faixas": [
      {
        "ate": 2428.8,
        "aliquota": 0,
        "parcelaDeduzir": 0
      },
      {
        "ate": 2826.65,
        "aliquota": 0.075,
        "parcelaDeduzir": 182.16
      },
      {
        "ate": 3751.05,
        "aliquota": 0.15,
        "parcelaDeduzir": 394.16
      },
      {
        "ate": 4664.68,
        "aliquota": 0.225,
        "parcelaDeduzir": 675.49
      },
      {
        "ate": null,
        "aliquota": 0.275,
        "parcelaDeduzir": 908.73
      }
    ],
    "reducaoMensal": {
      "isencaoAte": 5000,
      "reducaoMaxima": 312.89,
      "parcialAte": 7350,
      "parcela": 978.62,
      "coeficiente": 0.133145
    }
  },
  "pj": {
    "salarioMinimo": 1621,
    "aliquotaInss": 0.11,
    "percentualProLabore": 0.28,
    "mesesHistorico": 12,
    "limiteReceita12Meses": 3600000,
    "fatorR": {
      "limite": 0.28,
      "folhaZero": 0.01
    },
    "anexos": {
      "III": [
        {
          "ate": 180000,
          "aliquota": 0.06,
          "parcelaDeduzir": 0
        },
        {
          "ate": 360000,
          "aliquota": 0.112,
          "parcelaDeduzir": 9360
        },
        {
          "ate": 720000,
          "aliquota": 0.135,
          "parcelaDeduzir": 17640
        },
        {
          "ate": 1800000,
          "aliquota": 0.16,
          "parcelaDeduzir": 35640
        },
        {
          "ate": 3600000,
          "aliquota": 0.21,
          "parcelaDeduzir": 125640
        },
        {
          "ate": 4800000,
          "aliquota": 0.33,
          "parcelaDeduzir": 648000
        }
      ],
      "IV": [
        {
          "ate": 180000,
          "aliquota": 0.045,
          "parcelaDeduzir": 0
        },
        {
          "ate": 360000,
          "aliquota": 0.09,
          "parcelaDeduzir": 8100
        },
        {
          "ate": 720000,
          "aliquota": 0.102,
          "parcelaDeduzir": 12420
        },
        {
          "ate": 1800000,
          "aliquota": 0.14,
          "parcelaDeduzir": 39780
        },
        {
          "ate": 3600000,
          "aliquota": 0.22,
          "parcelaDeduzir": 183780
        },
        {
          "ate": 4800000,
          "aliquota": 0.33,
          "parcelaDeduzir": 828000
        }
      ],
      "V": [
        {
          "ate": 180000,
          "aliquota": 0.155,
          "parcelaDeduzir": 0
        },
        {
          "ate": 360000,
          "aliquota": 0.18,
          "parcelaDeduzir": 4500
        },
        {
          "ate": 720000,
          "aliquota": 0.195,
          "parcelaDeduzir": 9900
        },
        {
          "ate": 1800000,
          "aliquota": 0.205,
          "parcelaDeduzir": 17100
        },
        {
          "ate": 3600000,
          "aliquota": 0.23,
          "parcelaDeduzir": 62100
        },
        {
          "ate": 4800000,
          "aliquota": 0.305,
          "parcelaDeduzir": 540000
        }
      ]
    }
  },
  "fontes": [
    "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026",
    "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/exemplos-de-aplicacao-da-lei-15-270-2025",
    "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm",
    "https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/D12797.htm"
  ],
  "observacoes": [
    "Simulação mensal de rendimentos de trabalho autônomo, com Livro Caixa ou desconto simplificado, sem dependentes ou outras deduções informadas.",
    "Comparativo estima receita constante e pró-labore pelo percentual cadastrado, respeitando o salário mínimo. Não inclui encargos patronais, retenções ou segregação de receitas.",
    "Fator R usa os meses anteriores informados ou um cenário mensal constante; não contempla início de atividade nem receita acima do sublimite do ISS."
  ]
}
$parametros$::jsonb);
