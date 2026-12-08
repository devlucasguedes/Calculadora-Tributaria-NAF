# Simulações e histórico

## POST /api/simulacoes

Calcula no backend, persiste e retorna o comparativo PF/PJ com memória. A decisão do projeto em 07/12/2026 foi seguir o **enunciado completo**, com Fator R, redutor da Lei 15.270/2025 e transição da LC 214/2025. As fórmulas simplificadas das [diretivas didáticas](https://docs.google.com/document/d/15VuqLbwecbfF_Ud1A0-eMwAtbrLNkL7snQZ3iOMTIh4/edit) não substituem essas regras.

Exige JWT. Exemplo de corpo:

```json
{
  "profissao": "psicologo",
  "ano": 2026,
  "rendaMensal": 10000,
  "custosMensais": 1000,
  "folhaPagamento": 2800,
  "proLabore": 2800,
  "modoFatorR": "previsao",
  "cumpreObrigacoesAcessorias": true
}
```

Profissão, ano, renda e custos são obrigatórios. Valores monetários aceitam números ou strings decimais não negativos com até duas casas. Renda respeita o limite cadastrado (inicialmente R$ 15.000/mês). O Fator R requer renda positiva e folha explicitamente informada, inclusive zero. Pró-labore separado é opcional: omitido, usa a folha como cenário de pró-labore; sem ambos, profissões sem Fator R usam a estimativa parametrizada. Pró-labore não pode exceder a folha total. O Anexo IV contempla titular sem empregados: folha informada deve coincidir com o pró-labore.

`modoFatorR` aceita `previsao` (padrão, receita e folha constantes) ou `historico`, com `historico: [{"receita": 20000, "folha": 6000}, ...]` preenchendo os meses anteriores exigidos nos parâmetros. O mês atual fica fora do histórico. Folha e pró-labore do mês atual são informados separadamente.

`cumpreObrigacoesAcessorias` é booleano, padrão `true`, e aparece como opção nas telas. Representa obrigações de CBS/IBS cumpridas ou ainda não exigíveis. `false` calcula um cenário de débitos sem dispensa, sem créditos, compensações ou exclusões da base; não equivale à apuração fiscal completa de contribuinte inadimplente.

Resposta: **201**, `Location: /api/simulacoes/{id}`, `{ simulacao, memoria, pontoEquilibrio }`. A conta vem do JWT; resultados, memória e `userId` enviados pelo cliente são ignorados. Entrada inválida responde 400, ano ausente do banco 404, parâmetros completos ausentes/inválidos ou falha de armazenamento 503. Não há fallback de alíquotas em código.

### Regras e memória

- **PF:** INSS de contribuinte individual que atende pessoas físicas, com piso e teto. IRPF usa a maior dedução entre INSS + Livro Caixa e desconto simplificado; aplica tabela progressiva e redutor mensal sobre a renda bruta, limitado ao imposto. Total PF soma INSS, IRPF e CBS/IBS devidos.
- **PJ:** empresa do Simples, Anexo III/V pelo Fator R ou IV para advocacia, alíquota efetiva conforme receita acumulada. Inclui INSS do pró-labore com teto, complemento ao piso quando aplicável, IRPF do pró-labore com redutor e CPP do titular no Anexo IV. A alíquota do Anexo IV não contém essa CPP.
- **CBS/IBS de 2026:** taxas de transição de 0,9%/0,1%, com reduções cadastradas para serviços de saúde elegíveis (60%) e profissões regulamentadas (30%). Presume prestação típica da profissão, enquadrada na classificação e nos requisitos legais do benefício. PF usa receita anual projetada para a regra de nanoempreendedor; o limite de R$ 40.500 é estrito. Contribuinte regular tem recolhimento dispensado. As alíquotas de teste não incidem no Simples Nacional, independentemente do checkbox (art. 348, III, c).
- **Comparação:** totais finais arredondados para centavos; renda líquida = receita − custos − tributos/encargos. Pró-labore é transferência ao titular e não é novamente subtraído da renda líquida conjunta. Custos de pessoal diferentes do pró-labore precisam estar nos custos operacionais informados. Um empate não anuncia vencedor nem economia.

`memoria.versao = 2` guarda entradas normalizadas, profissão, ano, revisão dos parâmetros, fontes, hipóteses, PF, PJ, Fator R e comparativo. `pf.consumo` e `pj.consumo` registram alíquotas de transição/aplicadas, base, valores apurados/dispensados/devidos e motivo. `pf.imposto` é apenas IRPF; `pf.total` e `simulacao.impostoPF` são o total PF. `pj.total` inclui tributos da empresa e do titular. Intermediários mantêm precisão de cálculo; totais e tributos cobrados são arredondados para centavos.

Telas, relatório PDF e gráfico exibem os resultados do servidor. O gráfico mantém custos e folha/pró-labore informados fixos; no histórico real também mantém receita/folha anteriores fixas. Sem pró-labore informado, usa a estimativa parametrizada conforme a receita de cada ponto.

### Escopo e atualização do banco

A nova migração `20261207090000_simulacao_completa` acrescenta `previdencia` e `consumo` ao JSON de parâmetros de 2026, preservando as faixas e alíquotas existentes. Execute `npx prisma migrate deploy` no backend (o startup Docker já executa). Anos novos exigem seus próprios parâmetros e regras de transição; a API não reaproveita silenciosamente a configuração de 2026. Mudanças posteriores de taxas, pisos, tetos ou reduções são feitas somente no banco.

O cenário não inclui outros vínculos previdenciários, dependentes, ISS municipal de autônomo, créditos de CBS/IBS, retenções de terceiros, salários/encargos de empregados no Anexo IV, receitas segregadas, início de atividade ou tributação anual de altas rendas. O teto mensal atual não alcança a hipótese de dividendos mensais superiores a R$ 50 mil. Esses limites são exibidos na memória; o enunciado completo não transforma o simulador em ferramenta de apuração de todos os regimes fiscais.

O endpoint legado `POST /calculos` permanece compatível com seu modelo anterior. O frontend usa exclusivamente `/api/simulacoes`. Registros já salvos nunca são recalculados ao consultar o histórico.

### Exemplos de verificação

Com parâmetros iniciais de 2026, renda de R$ 10.000, custos de R$ 1.000, profissão médico/psicólogo e folha/pró-labore de R$ 2.800:

| Parcela | Valor |
| --- | ---: |
| INSS PF | R$ 1.695,11 |
| IRPF PF após deduções | R$ 1.100,11 |
| Total PF (com dispensa CBS/IBS) | R$ 2.795,22 |
| Simples III | R$ 600,00 |
| INSS PJ | R$ 308,00 |
| Total PJ | R$ 908,00 |
| Renda líquida PF / PJ | R$ 6.204,78 / R$ 8.092,00 |

Sem dispensa, CBS/IBS da PF são R$ 36 + R$ 4 e seu total passa a R$ 2.835,22; PJ permanece R$ 908. Com folha R$ 2.799,99, o Fator R fica abaixo do limite e usa Anexo V. Em advocacia com pró-labore R$ 2.800, Simples IV = R$ 450, INSS = R$ 308, CPP = R$ 560 e total PJ = R$ 1.318.

### Fontes

- [Tabela e redutor do IRPF de 2026](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026).
- [Tabela de contribuição do INSS](https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal).
- [Solução de Consulta Cosit 79/2021: pró-labore, CPP e complemento](https://normas.receita.fazenda.gov.br/sijut2consulta/anexoOutros.action?idArquivoBinario=61499).
- [LC 214/2025, arts. 26, 127, 130, 343, 346 e 348](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm).
- [Orientações conjuntas RFB/CGIBS sobre dispensa em 2026](https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2025/dezembro/comunicado-conjunto/).

## Consultas e exclusão

Todas as rotas exigem `Authorization: Bearer <token>`. O usuário é obtido exclusivamente do JWT validado. IDs ou filtros de usuário enviados no corpo/query não ampliam o acesso.

| Método e rota | Resposta |
| --- | --- |
| `GET /api/simulacoes` | 200 e array das simulações da conta, mais recentes primeiro; `[]` se vazio |
| `GET /api/simulacoes/{id}` | 200 e simulação com sua memória persistida |
| `DELETE /api/simulacoes/{id}` | 204 sem corpo após exclusão permanente |

Identificador inválido retorna 400. Registro inexistente ou de outra conta retorna a mesma resposta 404, inclusive na exclusão. Falhas de armazenamento retornam 503 sem detalhes internos. Todas as respostas de histórico usam `Cache-Control: private, no-store`.

A API reutiliza os registros da tabela `calculos`, preservando o histórico existente, sem recalcular resultados ou expor `userId`. Cada objeto inclui `id`, `tipoProfissao`, `faturamento`, `custos`, `impostoPF`, `impostoPJ`, `melhorOpcao`, `economiaMensal`, `createdAt`, `ano` e `memoria`. Registros antigos podem ter ano/memória nulos. A ordenação usa data e ID para desempate.

Na tela Histórico, **Ver detalhes** consulta o endpoint individual. **Excluir simulação** pede confirmação, remove o registro após sucesso da API e atualiza a lista/CSV. Falhas não removem o item da tela. O endpoint antigo `/calculos/historico` continua disponível para clientes existentes.

## Testar

Com duas contas, crie simulações em ambas. O GET de uma conta deve listar apenas seus registros. Usando o ID da outra conta, GET e DELETE devem responder 404 e manter o registro. Exclua um registro próprio: deve retornar 204; consultas posteriores devem retornar 404. Sem JWT, todas as operações retornam 401.

`npm test` no backend cobre isolamento entre contas, consulta individual, registros antigos, exclusão, IDs inválidos e falhas de armazenamento. Rode também os testes, lint e build do frontend.
