# Histórico de simulações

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
