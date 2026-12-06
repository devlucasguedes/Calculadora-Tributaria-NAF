# Fator R no backend

A tela PJ oferece dois modos para as profissões indicadas no catálogo como sujeitas ao Fator R:

- **Previsão mensal** (opção inicial): coleta um faturamento mensal e uma folha/pró-labore mensal. Repete os dois valores por 12 meses em um cenário hipotético, sem exigir o preenchimento individual do histórico.
- **Histórico real de 12 meses**: usa os valores de cada mês anterior, sem substituir meses vazios por projeções.

## Previsão mensal

A função `preverFatorR` reutiliza as mesmas tabelas, validações e arredondamento do cálculo histórico. Os totais projetados são `receita mensal × 12` e `folha mensal × 12`. O resultado identifica o Fator R e o anexo como previstos, mostra o Simples mensal e informa a folha mensal de referência para atingir 28% nesse cenário, arredondada para cima ao centavo.

O faturamento sozinho não determina o Fator R: a folha deve ser informada, inclusive `0` quando não houver. A previsão não substitui os dados reais, não determina o anexo de uma empresa com histórico variável e não implementa as regras específicas de início de atividade.

Exemplos com receita mensal de R$ 8.000, constante durante 12 meses:

| Folha mensal | Fator R previsto | Anexo previsto | Simples mensal previsto |
| --- | --- | --- | --- |
| R$ 2.240 | 28% | III | R$ 480 |
| R$ 2.000 | 25% | V | R$ 1.240 |
| R$ 0 | 1% (regra para folha zero) | V | R$ 1.240 |

Esses valores não incluem INSS nem eventual IRPF sobre pró-labore. Os dois modos são calculados pelo POST /api/simulacoes e salvos com sua memória. O comparativo inclui também o INSS estimado sobre o pró-labore. Consulte as pendências de homologação em simulacoes-api.md.

Ao mudar o modo ou qualquer entrada, o resultado anterior é removido. Alternar entre os modos preserva os campos preenchidos de cada um; mudar a profissão reinicia os dados de folha e histórico.

## Histórico real de 12 meses

Neste modo, a tela coleta o faturamento do mês de apuração e a receita bruta
e a despesa mensal elegível com folha/pró-labore de cada um dos **12 meses
anteriores**. O mês de apuração não faz parte desse histórico. Campos vazios
não são tratados como zero: meses sem movimento devem ser preenchidos com `0`.

O cálculo histórico usa `FS12 / RBT12`, somando os valores reais informados. Não multiplica
um mês por 12 nem calcula a média dos percentuais mensais. Fator R de pelo menos
28% seleciona o Anexo III; abaixo disso, o Anexo V. A comparação ocorre em centavos
inteiros, sem arredondar o percentual antes de escolher o anexo. Para FS12 zero
e RBT12 positivo, aplica-se o Fator R regulamentar de 1%.

A receita acumulada também determina a faixa e a alíquota efetiva:

`alíquota efetiva = (RBT12 × alíquota nominal − parcela a deduzir) / RBT12`

O imposto estimado é essa alíquota aplicada ao faturamento do mês de apuração.
O arredondamento monetário acontece somente no resultado final, em centavos.

## Exemplo de regressão

Com receita de R$ 10.000 em cada mês, folha de R$ 3.000 no mês imediatamente
anterior, R$ 1.000 no segundo mês anterior e R$ 2.000 nos outros dez meses,
os totais são R$ 120.000 de receita e R$ 24.000 de folha. O Fator R é **20%**, e
o anexo é **V**. Projetar somente o mês de R$ 3.000 de folha produziria 30% e
selecionaria incorretamente o Anexo III.

Com RBT12 de R$ 240.000, o Anexo III usa alíquota efetiva de 7,3%; o V, de
16,125%. Para faturamento atual de R$ 10.000, os impostos são R$ 730,00 e
R$ 1.612,50, respectivamente.

## Escopo da simulação

- Mantém o limite existente de R$ 15.000 para o faturamento do mês de apuração.
- Aceita RBT12 positivo até R$ 3.600.000, com as cinco primeiras faixas dos
  Anexos III e V. Receitas históricas mensais não são limitadas ao valor do mês atual.
- Não calcula empresas sem receita nos 12 meses anteriores ou em início de atividade.
- Valores acima de R$ 3.600.000 são recusados com explicação: o tratamento do
  sublimite do ISS depende de informações não coletadas nesta tela.
- O componente Simples não inclui INSS/IRPF do pró-labore, retenções ou receitas segregadas. O comparativo adiciona o INSS estimado separadamente.
- Executa o cálculo exclusivamente no backend e salva o resultado no histórico da conta.
- O fluxo das profissões anteriores continua usando a integração existente.

## Validação

Na pasta `backend`, execute `npm test`. No frontend, execute `npm test`, `npm run lint` e `npm run build`.
Os testes cobrem históricos variáveis, previsões com valores constantes, o limite exato de 28%,
referência de folha arredondada para cima, folha zero, faixas e alíquotas efetivas,
arredondamento e entradas inválidas.

## Referências

- [LC 123/2006, art. 18 e Anexos III e V](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm).
- [Resolução CGSN 140/2018, art. 26](https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=92278).
- [Explicação do Fator R da Contabilizei](https://www.contabilizei.com.br/contabilidade-online/fator-r-simples-nacional/).
