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

## Parâmetros por ano

`GET /api/parametros?ano=2026` é público e retorna `ano`, `atualizadoEm`, `limiteRendaMensal`, `pf`, `pj`, `fontes` e `observacoes`. O ano é obrigatório e deve ter quatro dígitos (1900–9999). Respostas: 200 para um conjunto válido, 400 para ano ausente/malformado, 404 para ano não cadastrado e 503 para banco indisponível ou configuração incompleta. As duas consultas usam `Cache-Control: no-store`.

As alíquotas são frações (`0.06` = 6%) e os valores monetários estão em reais. As faixas são ordenadas pelo teto inclusivo `ate`; a última faixa PF usa `null` para indicar ausência de teto. Cada faixa contém `aliquota` e `parcelaDeduzir`.

| Campo | Conteúdo |
| --- | --- |
| `pf.faixas` | Tabela mensal progressiva de IRPF |
| `pf.descontoSimplificadoMensal`, `pf.deducaoDependente` | Deduções de referência; a interface atual não solicita dependentes |
| `pf.reducaoMensal` | Limites e coeficientes da redução do imposto mensal |
| `pj.anexos.III`, `.IV`, `.V` | Faixas do Simples Nacional |
| `pj.salarioMinimo`, `.aliquotaInss`, `.percentualProLabore` | Parâmetros do cenário de pró-labore |
| `pj.fatorR` | Limite para escolha III/V e valor aplicável quando a folha acumulada é zero |
| `pj.mesesHistorico`, `.limiteReceita12Meses` | Período de referência e limite de receita coberto pelo simulador |

A migração `20261206110000_parametros` cria `parametros_tributarios`, cadastra **somente 2026** e adiciona ano/memória aos cálculos salvos. Dados antigos continuam disponíveis, com esses campos nulos. As migrações não reaplicam o cadastro inicial na reinicialização. O JSON em `src/test/fixtures` é exclusivo dos testes e nunca é usado como reserva pela aplicação.

### Alterar uma alíquota sem modificar código

Em um banco de teste, execute:

```sql
UPDATE parametros_tributarios
SET dados = jsonb_set(dados, '{pj,anexos,III,0,aliquota}', '0.07'::jsonb)
WHERE ano = 2026;
```

`atualizadoEm` é atualizado também em alterações por SQL. A próxima consulta e o próximo cálculo usam 7% na primeira faixa do Anexo III. Para restaurar o cadastro inicial, troque `0.07` por `0.06`. Para cadastrar outro ano, insira seu conjunto completo e validado em outra linha; não reutilize automaticamente as regras de 2026 como se fossem vigentes em outro ano.

PF, PJ e Comparativo permitem informar o ano. Sem parâmetros válidos, o cálculo fica bloqueado e a tela informa o motivo. Os cálculos persistidos consultam o banco no servidor a cada `POST /calculos` e retornam a memória usada, incluindo o ano. O novo POST /api/simulacoes consulta os parâmetros e calcula o Fator R no servidor; o navegador apenas envia as entradas e exibe os resultados. Gráfico, detalhamento e PDF usam os mesmos valores da simulação. Uma atualização posterior não recalcula nem sobrescreve o histórico salvo.

Por compatibilidade, clientes antigos que não enviam `ano` no `POST /calculos` usam o ano corrente do servidor. Isso não dispensa o ano no `GET /api/parametros` nem cria parâmetros para anos sem cadastro.

### Dados iniciais e escopo

O conjunto de 2026 usa a [tabela mensal e redução de IRPF da Receita Federal](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026), os [exemplos oficiais de aplicação da redução](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/exemplos-de-aplicacao-da-lei-15-270-2025), os anexos da [LC 123/2006](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm) e o salário mínimo do [Decreto 12.797/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/D12797.htm). O IRPF passa a considerar a dedução mais favorável entre custos informados e desconto simplificado, além da redução calculada sobre a renda tributável mensal bruta.

O comparativo continua sendo um cenário simplificado: receita mensal constante projetada pelo período de referência, pró-labore estimado, Simples e INSS do segurado. Não inclui CPP externa ao DAS no Anexo IV, IRPF do pró-labore, outras deduções pessoais, retenções ou receitas segregadas. O Fator R com histórico utiliza as receitas e folhas efetivamente informadas; a previsão repete valores mensais constantes. O simulador limita a receita acumulada a R$ 3,6 milhões no cadastro inicial e não cobre início de atividade ou efeitos do sublimite do ISS acima desse valor. Alterações na fórmula ou no escopo exigem desenvolvimento; alterações nos valores cadastrados exigem apenas atualização do banco.

### Verificação

```powershell
curl.exe -i "http://localhost:3000/api/profissoes"
curl.exe -i "http://localhost:3000/api/parametros?ano=2026"
curl.exe -i "http://localhost:3000/api/parametros?ano=2025"
curl.exe -i "http://localhost:3000/api/parametros"
```

Espera-se, respectivamente: 200, 200, 404 (sem cadastro de 2025) e 400. Rode `npm test` em backend/frontend e `npm run lint`/`npm run build` no frontend. Os testes cobrem os exemplos de IRPF da Receita, limites do Fator R, alterações de alíquotas, validação do ano, indisponibilidade e preservação da memória já salva.
