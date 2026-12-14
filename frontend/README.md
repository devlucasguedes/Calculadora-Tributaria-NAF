# 💻 Calculadora Tributária NAF - Frontend Application

Esta pasta contém a interface gráfica de usuário (Single Page Application) da Calculadora Tributária, projetada com foco em experiência do usuário (UX) e responsividade para os atendimentos do NAF.

## 🛠️ Tecnologias e Bibliotecas
* **Core:** ReactJS estruturado e compilado via Vite (Node Alpine no ecossistema Docker).
* **Roteamento:** React Router Dom com gerenciamento de rotas protegidas (bloqueio de acesso sem token).
* **Estilização:** Tailwind CSS com transições fluidas e efeitos modernos de animação.
* **Comunicação:** Axios configurado com *interceptors* para injeção automática do Bearer Token JWT no cabeçalho das requisições.
* **Exportação:** jsPDF para relatórios de estimativa com texto selecionável e gráficos vetoriais.

## Tema claro e escuro

Use o seletor de sol e lua no menu principal ou no canto superior direito das telas de login, cadastro e recuperação de senha. Com o teclado, use Tab para chegar a **Tema escuro** e pressione Espaço para alternar.

Na primeira visita, a página segue o tema do sistema. Ao escolher um tema, o navegador salva `claro` ou `escuro` na chave `naf-tema` do `localStorage`. A escolha vale para o mesmo endereço e perfil de navegador, inclusive após sair da conta. Para conferir, troque o tema, feche a aba e abra o mesmo endereço novamente.

## Testes de interface com React Testing Library

A suíte `tests/interface.test.jsx` contém **8 testes** executados com Vitest, React Testing Library, `user-event` e os matchers de `jest-dom`:

| Teste | Comportamento verificado |
| --- | --- |
| Login vazio | Exibe os campos obrigatórios e não envia credenciais. |
| Login válido | Envia email/senha, salva a sessão e navega para `/Home`. |
| Cadastro | Recusa senhas diferentes antes de criar a conta. |
| Comparativo | Envia os dados preenchidos e exibe os valores e a memória recebidos da API. |
| Falha nos parâmetros | Bloqueia o cálculo, exibe o erro e permite tentar novamente. |
| Histórico vazio | Desabilita a exportação e oferece acesso ao primeiro cálculo. |
| Exclusão no histórico | Abre os detalhes, exige confirmação e remove o registro da tela após o sucesso da API. |
| Saída da conta | Alterna o tema, limpa a sessão e mantém a preferência salva ao voltar à página pública. |

Na raiz do repositório, com Node.js 26 (a versão usada no CI):

```bash
cd frontend
npm ci
npm run test:ui
```

Os testes renderizam as páginas e componentes reais em um DOM simulado pelo jsdom. Os hooks e o React Router também são reais; somente as respostas do módulo `services/api` são simuladas. Não é necessário iniciar Vite, backend, Docker ou banco de dados. Os testes interagem com os campos e botões pelos seus rótulos e nomes acessíveis.

`tests/fixtures/simulacao.json` contém uma resposta fixa de simulação de 2026 para verificar a apresentação dos dados. Os testes não importam nem executam as regras tributárias do backend. A suíte não verifica o layout em um navegador real nem a comunicação com a API em execução.

`npm test` executa os testes de regressão existentes e os 8 testes de interface. Para rodar apenas as regressões de serviços, CSV e PDF, use `npm run test:regression`. O GitHub Actions executa as duas suítes em etapas separadas, além de lint e build.

## 📄 Fluxos e Telas Conectadas à API
* **Acesso e Sessão:** Formulários reais e validados de **Login** e **Cadastro**, armazenando o token no `localStorage`.
* **Painel Interno:** Home integrada protegendo o acesso às calculadoras.
* **Simuladores Conectados:** Telas de Cálculo PF, Cálculo PJ e Análise de Vantagem Comparativa disparando parâmetros ao motor fiscal do servidor e atualizando os estados em tempo real.
* **Histórico de Simulações:** Página com tabela responsiva que busca e renderiza o histórico de simulações salvas no banco de dados do usuário autenticado.

## Perguntas frequentes

A página pública **/faq** reúne perguntas sobre o uso das calculadoras, o Fator R, o gráfico de ponto de equilíbrio, o histórico e as exportações em PDF e CSV. O link **FAQ** está no menu de visitantes e usuários conectados, incluindo a versão para celular.

As respostas abrem e fecham com clique, Enter ou Espaço, sem limitar a altura do conteúdo. Os atalhos por assunto levam às respectivas seções. A página inicial mantém um resumo e o link **Ver todas as perguntas**; ambos usam o mesmo conteúdo de `src/data/faq.js` e o componente `ListaFaq`.

O FAQ diferencia os cálculos salvos na conta das simulações locais de Fator R e explica a previsão mensal. As rotas das calculadoras, da página inicial e do histórico mantêm seus endereços.

## Sobre o projeto e contato

A página pública **/sobre** apresenta o NAF / Universidade Christus e o objetivo da calculadora. Está disponível pelo menu de visitantes e usuários conectados e pelo link **Sobre o projeto** no rodapé.

O botão **Escrever para o NAF** usa um link `mailto:` para abrir o aplicativo de e-mail com destinatário e assunto preenchidos. O endereço fica visível para copiar em outro serviço de e-mail. A página não envia mensagens pelo servidor.

O contato `naf01.dl@unichristus.edu.br` foi consultado na [publicação institucional da Universidade Christus](https://www.unichristus.edu.br/unichristus-disponibiliza-auxilio-gratuito-para-declaracao-do-imposto-de-renda/). A apresentação do núcleo se baseia na [página de infraestrutura da instituição](https://www.unichristus.edu.br/infraestrutura/). Ambas as fontes estão vinculadas na tela.

## Gráfico de ponto de equilíbrio

Em **Home → Gerar Comparativo**, preencha os dados e clique em **Analisar Vantagem Tributária**. Abaixo do resultado aparece um gráfico com:

* Curvas de IRPF (PF) e Simples Nacional + INSS (PJ).
* Renda de R$ 0 a R$ 15.000, mantendo os custos dedutíveis informados fixos.
* Ponto de equilíbrio estimado e destaque da faixa em que os tributos de PJ são menores.
* Controle de renda acessível por teclado e exploração com mouse ou toque, sem novas requisições ou registros no histórico.
* Mensagem explícita quando não há vantagem para PJ no intervalo analisado.

O gráfico usa SVG responsivo, sem biblioteca adicional. Os dados vêm do mesmo cálculo do backend que produz o resultado; as regras tributárias existentes foram preservadas. A funcionalidade contempla as profissões já disponíveis no comparativo: psicólogo, arquiteto e advogado. A projeção não inclui honorários contábeis, despesas de abertura/manutenção nem o simulador separado de Fator R de médico e dentista.

Ao alterar profissão, renda ou custos, execute a análise novamente. Frontend e backend devem estar atualizados para receber o campo `pontoEquilibrio` na resposta da API.

## Previsão mensal de Fator R

Em **Cálculo PJ**, selecione **Médico(a)** ou **Dentista** e use **Previsão mensal**. Informe um faturamento e uma folha/pró-labore mensal e clique em **Calcular previsão**. O sistema projeta os mesmos valores por 12 meses e mostra o Fator R, o anexo previsto e o Simples Nacional mensal, com aviso de que é um cenário hipotético.

Para usar os dados efetivos de cada mês, selecione **Histórico real de 12 meses**. A troca entre modos preserva os campos preenchidos, mas invalida o resultado anterior. Somente a renda não define o Fator R: a folha também é obrigatória, podendo ser zero.

O resultado não inclui INSS nem eventual IRPF do pró-labore. Os cálculos de Fator R continuam locais e não aparecem no histórico exportável em CSV. Consulte [as regras e exemplos](../docs/fator-r.md).

## PDF do comparativo

Após calcular, use **Baixar relatório em PDF**. A exportação inclui:

* Cabeçalho do NAF / Universidade Christus, data e hora de emissão no fuso de Fortaleza (UTC-3) e aviso de estimativa.
* Profissão, receita e custos da simulação concluída.
* Gráfico de barras com os tributos mensais de PF e PJ, na mesma escala.
* Memória de cálculo de IRPF, Simples Nacional e INSS, com base, alíquota, dedução, valor e fórmulas usadas no comparativo.
* Segunda página com as curvas de ponto de equilíbrio, faixas favoráveis à PJ e hipóteses da projeção, quando os dados estiverem disponíveis.

O PDF usa os valores do resultado, sem recalcular os tributos. O layout A4 é independente da largura da tela; o controle interativo de renda não altera a simulação exportada. A biblioteca de PDF é carregada somente ao solicitar o download. Uma falha na exportação exibe uma mensagem e permite tentar novamente.

## Exportação do histórico em CSV

Em **Histórico**, clique em **Exportar histórico (CSV)**. O arquivo contém todas as simulações carregadas da conta conectada, na mesma ordem da listagem, com data, hora, profissão, faturamento, custos dedutíveis, impostos PF/PJ, melhor opção e economia mensal. Não inclui identificadores internos, dados de login ou simulações de outras contas.

A exportação usa os registros já consultados, sem recalcular tributos ou gravar novas simulações. O botão fica desabilitado durante o carregamento, em caso de erro e quando o histórico está vazio. Mensagens de sucesso e erro são anunciadas a leitores de tela.

O CSV usa UTF-8 com BOM, separador `;`, vírgula decimal e duas casas decimais, sem separador de milhar. As datas e horas usam Fortaleza (UTC-3), inclusive na tela. Custos ausentes em registros antigos ficam vazios; zero é exportado como `0,00`. Textos com aspas e quebras de linha são escapados; textos com início de fórmula recebem um apóstrofo de proteção.

No Excel configurado para outro separador, importe por **Dados → De Texto/CSV**, escolhendo UTF-8, ponto e vírgula e localidade Português (Brasil). A exportação é CSV, sem gerar um arquivo XLSX.

Execute `npm test` para verificar valores, datas, ordem, campos ausentes e escape do CSV.

## 🚀 Execução Local (Desenvolvimento Isolado)

Se preferir rodar ou testar apenas a interface do React de forma isolada sem o Docker Compose da raiz:

### Passo a Passo
1. Garanta que está na pasta correta:
    ```bash
    cd frontend
    ```
2. Instale as dependências do ecossistema:
    ```bash
    npm install
    ```
3. Inicie o servidor do Vite em ambiente de desenvolvimento local:
    ```bash
    npm run dev
    ```
