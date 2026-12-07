# Histórico de simulações

## POST de simulação — revisão pendente das diretivas

**O POST ainda está em preparação para o requisito completo: CBS e IBS não foram implementados.** As [diretivas do trabalho](https://docs.google.com/document/d/15VuqLbwecbfF_Ud1A0-eMwAtbrLNkL7snQZ3iOMTIh4/edit) foram recebidas e lidas em 07/12/2026. O documento adota simplificações diferentes do enunciado que pede o redutor legal do IRPF, Fator R e transição CBS/IBS. A escolha de qual regra prevalece está pendente; não considerar o POST homologado enquanto isso não for definido.

Diferenças a resolver antes da conclusão:

| Tema | Diretivas fornecidas | Implementação atual do PR |
| --- | --- | --- |
| PF | INSS de 20% da receita; IR sobre receita menos INSS e custos, com taxas de 0%, 15% ou 27,5% | IRPF pela tabela progressiva e redutor mensal; ainda sem INSS de PF |
| Psicólogos e arquitetos | Anexo III presumido, taxa de 6% | Anexo III ou V conforme Fator R, com faixa conforme receita acumulada |
| Advogados | Anexo IV com taxa simplificada de 15% | Tabela do Anexo IV cadastrada no banco |
| PJ | Renda líquida após Simples, custos e, quando previsto no documento, imposto sobre dividendos | Simples e INSS sobre pró-labore; sem cálculo de dividendos |
| CBS/IBS | Não abordados | Pendentes |

Essas fórmulas didáticas não devem ser misturadas silenciosamente com o modelo do enunciado. As divergências foram encaminhadas para definição; o PR permanece em rascunho.

`POST /api/simulacoes` exige JWT e recebe, por exemplo:

```json
{
  "profissao": "psicologo",
  "ano": 2026,
  "rendaMensal": 10000,
  "custosMensais": 1000,
  "folhaPagamento": 2800,
  "proLabore": 2800,
  "modoFatorR": "previsao"
}
```

Profissão, ano, renda e custos são obrigatórios. Valores podem ser números ou strings decimais, não negativos e com até duas casas decimais. Para profissão sujeita ao Fator R, a folha é obrigatória, inclusive zero. O pró-labore separado é opcional: quando ausente, usa-se a folha informada como cenário de pró-labore; quando presente, não pode exceder a folha total. Sem folha nem pró-labore, profissões sem Fator R mantêm a estimativa já cadastrada no banco. Essa hipótese será revisada com as diretivas.

`modoFatorR` aceita `previsao` (padrão, valores mensais constantes) ou `historico`. O segundo exige `historico: [{"receita": 20000, "folha": 6000}, ...]` com todos os meses anteriores definidos nos parâmetros. O mês de apuração fica fora desse histórico. No modo histórico, a folha/pró-labore do mês atual continua sendo informada separadamente.

Resposta 201 com `Location: /api/simulacoes/{id}` e `{ simulacao, memoria, pontoEquilibrio }`. A memória inclui entradas normalizadas, profissão, ano, revisão dos parâmetros, PF com redutor de 2026, PJ, comparação e Fator R. A conta vem do JWT: resultados, memória e `userId` enviados pelo cliente são ignorados. Falha ao salvar retorna 503, sem anunciar sucesso.

As telas PF, PJ e Comparativo enviam os dados ao POST. O Fator R e seus testes ficam exclusivamente em `backend/src/services/fatorR.*`; não há implementação tributária desse cálculo no frontend. O relatório e o gráfico exibem a decisão e os valores do servidor. O gráfico mantém a folha/pró-labore informada constante ao variar a receita; no histórico real mantém também os totais anteriores fixos.

O endpoint legado `POST /calculos` permanece disponível para clientes antigos, com as hipóteses anteriores. O frontend utiliza somente o novo POST. Não é necessária migração adicional: os novos dados de entrada são registrados em `calculos.memoria`.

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
