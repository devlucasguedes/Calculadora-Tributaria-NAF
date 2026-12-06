# Catálogo de profissões

`GET /api/profissoes` é público e retorna um array de profissões ativas, ordenadas por `ordem` e `codigo`:

```json
[{"codigo":"psicologo","nome":"Psicólogo(a)","utilizaFatorR":true,"permiteComparativo":true,"anexo":"III"}]
```

A tabela `profissoes` é criada e preenchida uma única vez pela migração `20261206100000_profissoes`. Execute `npx prisma migrate deploy` e `npx prisma generate` no backend; no Docker, reconstrua a imagem para gerar o cliente Prisma atualizado. A inicialização não sobrescreve alterações feitas no catálogo.

`utilizaFatorR` é verdadeiro para psicologia, arquitetura, medicina e odontologia; advocacia usa o Anexo IV. Fonte: [LC 123/2006, art. 18](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm). `anexo` identifica o anexo usado no cenário do comparativo; o simulador de Fator R escolhe III/V conforme a folha informada. `permiteComparativo` indica o escopo do comparativo existente, não um enquadramento legal.

PF, PJ e Comparativo carregam suas opções da API. PJ usa `utilizaFatorR` para apresentar o simulador de folha, inclusive para psicólogos e arquitetos. Durante carregamento/falha os cálculos ficam bloqueados, com opção de tentar novamente. Sem registros, a API retorna `[]`; indisponibilidade do banco retorna 503. Não existe lista fixa de reserva.

Alterações em nome, ordem, disponibilidade (`ativo`) e Fator R aparecem na próxima consulta/abertura da tela. Exemplo em um banco de teste:

```sql
UPDATE profissoes SET nome = 'Psicologia (teste)' WHERE codigo = 'psicologo';
```

Para apontar o Vite para outra porta, configure `VITE_API_URL` no ambiente do frontend (padrão: `http://localhost:3000`).
