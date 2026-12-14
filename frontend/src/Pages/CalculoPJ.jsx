import CondicoesSimulacao from '../components/CondicoesSimulacao';
import MemoriaCompleta from '../components/MemoriaCompleta';
import { useState, useEffect, useMemo } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import useProfissoes from "../hooks/useProfissoes";
import EstadoConsulta from "../components/EstadoConsulta";
import useParametros from "../hooks/useParametros";
import AnoTributario from "../components/AnoTributario";
import { formatarMemoria, moeda } from "../utils/memoriaCalculo";

function ResultadoCalculo({
  resultado,
  mostrarEmail,
  setMostrarEmail,
  email,
  setEmail,
  mensagemEnvio,
  onEnviarEmail,
  isVisible,
  calculando,
}) {
  if (!resultado) return null;

  return (
    <div aria-live="polite" className={`bg-naf-subtle border border-naf-gray/20 rounded-xl shadow-inner mt-4 p-5 transition-all duration-700 ease-out delay-200 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0"}`}>
      {typeof resultado === "string" ? (
        <p className="text-naf-accent font-medium">{resultado}</p>
      ) : (
        <>
          <div className="space-y-2 text-sm text-naf-ink">
            <p><strong>Ano de referência:</strong> {resultado.ano}</p>
            <p><strong>Simples Nacional ({resultado.aliquota}):</strong> R$ {resultado.simples.toFixed(2)}</p>
            <p><strong>Pró-labore base:</strong> R$ {resultado.salarioBase.toFixed(2)}</p>
            <p><strong>INSS ({resultado.aliquotaInss}):</strong> R$ {resultado.inss.toFixed(2)}</p>
          </div>
          <p className="text-lg font-bold text-naf-accent mt-3 pt-3 border-t border-naf-gray/30">
            Total a pagar: R$ {resultado.total.toFixed(2)}
          </p>

          <MemoriaCompleta memoria={resultado.memoriaCompleta} />
          <div className="mt-5 pt-3 border-t border-naf-gray/30">
            <p className="text-sm font-medium text-naf-ink mb-3 text-center">Deseja receber os resultados por e-mail?</p>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setMostrarEmail(true)} className="bg-naf-action text-white px-5 py-2 rounded-xl hover:bg-naf-action-hover focus:outline-none focus:ring-2 focus:ring-naf-accent focus:ring-offset-2 transition shadow-sm text-sm font-medium cursor-pointer">Sim</button>
              <button onClick={() => setMostrarEmail(false)} className="bg-naf-card border border-naf-field text-naf-ink px-5 py-2 rounded-xl hover:bg-naf-tint focus:outline-none focus:ring-2 focus:ring-naf-accent focus:ring-offset-2 transition shadow-sm text-sm font-medium cursor-pointer">Não</button>
            </div>

            {mostrarEmail && (
              <div className="mt-4 space-y-3">
                <label htmlFor="emailResult" className="sr-only">Digite seu e-mail</label>
                <input disabled={calculando} id="emailResult" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Digite seu e-mail" className="w-full border border-naf-field px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none text-sm" />
                <button onClick={onEnviarEmail} className="w-full bg-naf-red text-white py-2 rounded-xl hover:bg-[#a62b18] focus:outline-none focus:ring-2 focus:ring-naf-accent focus:ring-offset-2 transition text-sm font-bold shadow-sm cursor-pointer">Enviar resultados</button>
              </div>
            )}

            <div aria-live="polite">
              {mensagemEnvio && <p className="text-naf-pj mt-3 text-sm font-bold text-center">{mensagemEnvio}</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function CalculoPJ() {
  const [renda, setRenda] = useState("");
  const [proLabore, setProLabore] = useState('');
  const [cumpreObrigacoes, setCumpreObrigacoes] = useState(true);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState(null);
  const [isVisible, setIsVisible] = useState(false);
  const [calculando, setCalculando] = useState(false);

  const [mostrarEmail, setMostrarEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [mensagemEnvio, setMensagemEnvio] = useState("");
  const catalogo = useProfissoes(false);
  const parametros = useParametros();
  const { profissao, setProfissao, profissoes } = catalogo;
  const [showTooltipRenda, setShowTooltipRenda] = useState(false);

  const [historicoPreenchido, setHistoricoFatorR] = useState([]);
  const historicoFatorR = useMemo(() => Array.from({ length: parametros.dados?.pj.mesesHistorico ?? 0 }, (_, i) => historicoPreenchido[i] ?? { receita: "", folha: "" }), [historicoPreenchido, parametros.dados?.pj.mesesHistorico]);
  const [modoFatorR, setModoFatorR] = useState("previsao");
  const [folhaMensal, setFolhaMensal] = useState("");
  const [custosMensais, setCustosMensais] = useState('0');
  const [resultadoFatorR, setResultadoFatorR] = useState(null);
  const [erroFatorR, setErroFatorR] = useState("");

  const usaFatorR = Boolean(catalogo.profissaoSelecionada?.utilizaFatorR);
  const token = localStorage.getItem("token");
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) {
      navigate("/");
    }
  }, [token, navigate]);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setResultado(null);
    setResultadoFatorR(null);
    setErroFatorR("");
    setMostrarEmail(false);
    setMensagemEnvio("");
  }, [profissao, renda, historicoFatorR, modoFatorR, folhaMensal, parametros.ano, custosMensais, proLabore, cumpreObrigacoes]);

  const handleRendaChange = (e) => {
    const valor = parseFloat(e.target.value);
    if (parametros.dados && valor > parametros.dados.limiteRendaMensal) {
      setErro(`O valor máximo permitido é ${moeda(parametros.dados.limiteRendaMensal)}`);
      setRenda(parametros.dados.limiteRendaMensal);
    } else {
      setErro("");
      setRenda(e.target.value);
    }
  };

  const formatarMoedaFatorR = (valor) =>
    valor.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

  const formatarPercentualFatorR = (valor) =>
    (valor * 100).toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 8,
    }) + "%";

  const calcularFatorR = async () => {
    setCalculando(true);
    setResultadoFatorR(null);
    setErroFatorR("");
    try {
      const { data } = await api.post('/api/simulacoes', {
        profissao, ano: parametros.ano, rendaMensal: renda, custosMensais,
        proLabore: proLabore === '' ? undefined : proLabore, cumpreObrigacoesAcessorias: cumpreObrigacoes,
        folhaPagamento: folhaMensal, modoFatorR,
        ...(modoFatorR === 'historico' ? { historico: historicoFatorR } : {}),
      });
      setResultadoFatorR({ ...data.memoria.fatorR, comparativo: data.simulacao, memoriaCompleta: data.memoria });
    } catch (error) {
      setErroFatorR(error.response?.data?.error || error.message);
    } finally {
      setCalculando(false);
    }
  };

  const atualizarHistoricoFatorR = (indice, campo, valor) => {
    setHistoricoFatorR(historicoFatorR.map((mes, posicao) =>
      posicao === indice ? { ...mes, [campo]: valor } : mes
    ));
  };

  const resetarEnvioEmail = () => {
    setMostrarEmail(false);
    setMensagemEnvio("");
  };

  const calcularPJ = async () => {
    if (calculando || (catalogo.indisponivel || parametros.indisponivel)) return;

    if (usaFatorR) {
      calcularFatorR();
      return;
    }

    const rendaTexto = String(renda).trim();
    const rendaNum = Number(rendaTexto);

    if (
      !/^\d+(\.\d{1,2})?$/.test(rendaTexto) ||
      !Number.isFinite(rendaNum) ||
      rendaNum <= 0 ||
      rendaNum > parametros.dados.limiteRendaMensal
    ) {
      setResultado(
        `Informe faturamento maior que zero, de até ${moeda(parametros.dados.limiteRendaMensal)}, com até duas casas decimais.`
      );
      return;
    }

    setCalculando(true);
    setResultado(null);
    setMostrarEmail(false);
    setMensagemEnvio("");

    try {
      const response = await api.post("/api/simulacoes", {
        profissao,
        ano: Number(parametros.ano),
        rendaMensal: renda,
        custosMensais, proLabore: proLabore === '' ? undefined : proLabore, cumpreObrigacoesAcessorias: cumpreObrigacoes,
      });

      const { impostoPJ } = response.data.simulacao;

      if (typeof impostoPJ !== "number" || !Number.isFinite(impostoPJ)) {
        throw new Error("O servidor retornou um resultado inválido.");
      }

      setResultado({ ...formatarMemoria(response.data.memoria).pj, ano: response.data.memoria.ano, memoriaCompleta: response.data.memoria });
      resetarEnvioEmail();
    } catch (error) {
      console.error("Erro ao salvar cálculo PJ:", error);
      const msg = error.response?.data?.error || "Erro ao processar cálculo no servidor.";
      setResultado(typeof msg === "string" ? msg : "Erro ao processar cálculo no servidor.");
    } finally {
      setCalculando(false);
    }
  };

  const enviarEmail = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMensagemEnvio("Por favor, insira um e-mail válido.");
      return;
    }
    setMensagemEnvio(
      "Demonstração: nenhum e-mail foi enviado. O envio real ainda não está implementado."
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-naf-page">
      <Navbar />

      <main className="flex-grow flex flex-col items-center justify-center p-4 sm:p-6">
        <div
          className={`w-full max-w-md bg-naf-card rounded-3xl shadow-xl p-6 sm:p-8 border border-naf-gray/20 transition-all duration-700 ease-out delay-200 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
        >
          <h2
            className={`text-2xl font-bold text-center mb-6 text-naf-ink transition-all duration-700 ease-out delay-300 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`}
          >
            Cálculo IR Pessoa Jurídica
          </h2>

          <div className="space-y-4">
            <EstadoConsulta {...catalogo} assunto="profissões" />
            <AnoTributario consulta={parametros} disabled={calculando} />
            <CondicoesSimulacao proLabore={proLabore} setProLabore={setProLabore} cumpreObrigacoes={cumpreObrigacoes} setCumpreObrigacoes={setCumpreObrigacoes} disabled={calculando} />
            <div>
              <label htmlFor="custosMensais" className="block text-sm font-medium mb-1">Custos mensais dedutíveis (R$)</label>
              <input id="custosMensais" type="number" min="0" step="0.01" value={custosMensais} disabled={calculando}
                onChange={event => setCustosMensais(event.target.value)} className="w-full border border-naf-field px-4 py-2 rounded-xl" />
            </div>
            <div
              className={`transition-all duration-700 ease-out delay-500 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
            >
              <label
                htmlFor="profissao"
                className="block mb-1 text-sm font-medium text-naf-ink"
              >
                Profissão
              </label>

              <select
                id="profissao"
                value={profissao}
                disabled={calculando || (catalogo.indisponivel || parametros.indisponivel)}
                onChange={(e) => {
                  setProfissao(e.target.value);
                  setHistoricoFatorR([]);
                  setModoFatorR("previsao");
                  setFolhaMensal("");
                  setErro("");
                }}
                className="w-full border border-naf-field px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none transition delay-75 duration-300 ease-in-out disabled:opacity-60"
              >
                {profissoes.map(({ codigo, nome }) => (
                  <option key={codigo} value={codigo}>{nome}</option>
                ))}
              </select>
            </div>

            {usaFatorR && (
              <fieldset className="rounded-xl border border-naf-gray/30 p-3 space-y-3 text-naf-ink">
                <legend className="px-1 text-sm font-bold">Como deseja calcular o Fator R?</legend>
                <label htmlFor="modo-fator-r-previsao" className="flex items-start gap-2 text-sm cursor-pointer">
                  <input disabled={calculando}
                    id="modo-fator-r-previsao"
                    type="radio"
                    name="modoFatorR"
                    value="previsao"
                    checked={modoFatorR === "previsao"}
                    onChange={() => setModoFatorR("previsao")}
                    className="mt-1 shrink-0 accent-naf-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naf-accent"
                  />
                  <span><strong>Previsão mensal</strong><br />Informe o faturamento e a folha de um mês.</span>
                </label>
                <label htmlFor="modo-fator-r-historico" className="flex items-start gap-2 text-sm cursor-pointer">
                  <input disabled={calculando}
                    id="modo-fator-r-historico"
                    type="radio"
                    name="modoFatorR"
                    value="historico"
                    checked={modoFatorR === "historico"}
                    onChange={() => setModoFatorR("historico")}
                    className="mt-1 shrink-0 accent-naf-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-naf-accent"
                  />
                  <span><strong>Histórico real de {parametros.dados?.pj.mesesHistorico} meses</strong><br />Use a receita e a folha de cada mês anterior.</span>
                </label>
              </fieldset>
            )}

            <div
              className={`transition-all duration-700 ease-out delay-500 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
            >
              <div className="relative flex items-center gap-1 mb-1">
                <label
                  htmlFor="renda"
                  className="text-sm font-medium text-naf-ink"
                >
                  {usaFatorR
                    ? modoFatorR === "previsao" ? "Faturamento mensal previsto (R$)" : "Faturamento do mês de apuração (R$)"
                    : "Faturamento Mensal (R$)"}
                </label>

                <button
                  type="button"
                  aria-label="Explicação sobre faturamento mensal"
                  aria-expanded={showTooltipRenda}
                  className="text-naf-muted hover:text-naf-ink focus:outline-none focus:ring-2 focus:ring-naf-accent rounded-full"
                  onMouseEnter={() => setShowTooltipRenda(true)}
                  onMouseLeave={() => setShowTooltipRenda(false)}
                  onFocus={() => setShowTooltipRenda(true)}
                  onBlur={() => setShowTooltipRenda(false)}
                >
                  <svg
                    className="w-4 h-4"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>

                {showTooltipRenda && (
                  <div
                    role="tooltip"
                    className="absolute z-20 w-64 max-w-full p-3 text-sm text-white bg-gray-800 rounded-xl shadow-xl bottom-full left-0 mb-2 border border-gray-700"
                  >
                    É o valor total bruto recebido no mês pelas notas fiscais
                    emitidas no seu CNPJ.
                  </div>
                )}
              </div>
              <input
                id="renda"
                type="number"
                min="0"
                max={parametros.dados?.limiteRendaMensal}
                step="0.01"
                inputMode="decimal"
                value={renda}
                disabled={calculando || (catalogo.indisponivel || parametros.indisponivel)}
                onChange={handleRendaChange}
                placeholder="Ex: 3000"
                className="w-full border border-naf-field px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none transition delay-75 duration-300 ease-in-out hover:shadow-sm disabled:opacity-60"
              />

              <div aria-live="polite" className="h-4">
                {erro && (
                  <p className="text-naf-accent text-xs mt-1 font-medium">
                    {erro}
                  </p>
                )}
              </div>
            </div>

            {usaFatorR && (
              <div className="space-y-3 text-naf-ink">
                {modoFatorR === 'previsao' && <p id="ajudaPrevisaoFatorR" className="rounded-xl border border-naf-gray/30 bg-naf-subtle p-3 text-sm">
                  Esta previsão considera o mesmo faturamento e a mesma folha em todos os {parametros.dados?.pj.mesesHistorico} meses.
                  O enquadramento real pode ser diferente se os valores variarem.
                </p>}
                <div>
                  <label htmlFor="folhaMensal" className="block mb-1 text-sm font-medium">
                    Pró-labore / folha do mês de apuração (R$)
                  </label>
                  <input disabled={calculando}
                    id="folhaMensal"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={folhaMensal}
                    onChange={event => setFolhaMensal(event.target.value)}
                    placeholder="Ex: 2240"
                    aria-describedby="ajudaFolhaMensal"
                    className="w-full min-w-0 border border-naf-field px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none"
                  />
                  <p id="ajudaFolhaMensal" className="text-xs mt-2">
                    Informe a folha elegível, incluindo pró-labore e encargos admitidos,
                    sem distribuição de lucros ou aluguéis. Use 0 se não houver folha.
                    Somente o faturamento não determina o Fator R.
                  </p>
                </div>
              </div>
            )}

            {usaFatorR && modoFatorR === "historico" && (
              <div
                className={`transition-all duration-700 ease-out delay-700 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`}
              >
                <h3 className="text-sm font-bold text-naf-ink">
                  Histórico dos {parametros.dados?.pj.mesesHistorico} meses anteriores
                </h3>
                <p id="ajudaHistoricoFatorR" className="text-xs text-naf-ink mt-2">
                  Informe os valores reais de cada mês anterior ao mês de
                  apuração, sem incluir o próprio mês de apuração. O 1º mês
                  anterior é o imediatamente anterior a ele. O Fator R será
                  a soma das folhas dividida pela soma das receitas.
                </p>
                <p id="ajudaFolhaPagamento" className="text-xs text-naf-ink mt-2">
                  Informe o total elegível da folha, incluindo pró-labore e
                  encargos admitidos, sem distribuição de lucros ou aluguéis.
                  Digite 0 nos meses sem receita ou sem folha. Preencha os
                  {parametros.dados?.pj.mesesHistorico} meses; esta simulação não contempla início de atividade.
                </p>
                <p className="text-xs text-naf-ink mt-2 mb-3">
                  Limite desta simulação: receita acumulada maior que zero e
                  de até {parametros.dados && moeda(parametros.dados.pj.limiteReceita12Meses)} nos {parametros.dados?.pj.mesesHistorico} meses anteriores.
                </p>
                <div className="space-y-3">
                  {historicoFatorR.map((mes, indice) => (
                    <fieldset
                      key={indice}
                      className="rounded-xl border border-naf-gray/30 p-3"
                      aria-describedby="ajudaHistoricoFatorR ajudaFolhaPagamento"
                    >
                      <legend className="px-1 text-xs font-semibold text-naf-ink">
                        {indice + 1}º mês anterior
                      </legend>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor={`receitaHistorico-${indice}`} className="block text-xs text-naf-ink mb-1">
                            Receita bruta (R$)
                          </label>
                          <input disabled={calculando}
                            id={`receitaHistorico-${indice}`}
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            value={mes.receita}
                            onChange={(e) => atualizarHistoricoFatorR(indice, "receita", e.target.value)}
                            className="w-full min-w-0 border border-naf-field px-3 py-2 rounded-lg focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor={`folhaHistorico-${indice}`} className="block text-xs text-naf-ink mb-1">
                            Pró-labore / folha (R$)
                          </label>
                          <input disabled={calculando}
                            id={`folhaHistorico-${indice}`}
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            value={mes.folha}
                            onChange={(e) => atualizarHistoricoFatorR(indice, "folha", e.target.value)}
                            className="w-full min-w-0 border border-naf-field px-3 py-2 rounded-lg focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none"
                          />
                        </div>
                      </div>
                    </fieldset>
                  ))}
                </div>
              </div>
            )}

            {usaFatorR && (
              <div aria-live="polite">
                {erroFatorR && <p role="alert" className="text-naf-accent text-sm font-medium">{erroFatorR}</p>}
              </div>
            )}

            <div
              className={`transition-all duration-700 ease-out delay-1000 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
            >
              <button
                type="button"
                onClick={calcularPJ}
                disabled={calculando || (catalogo.indisponivel || parametros.indisponivel)}
                className="w-full bg-naf-action text-white font-bold py-3 rounded-xl hover:bg-naf-action-hover focus:outline-none focus:ring-2 focus:ring-naf-accent focus:ring-offset-2 hover:scale-105 transition-all duration-300 ease-out shadow-md disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100 cursor-pointer"
              >
                {calculando ? "Calculando..." : usaFatorR && modoFatorR === "previsao" ? "Calcular previsão" : "Calcular"}
              </button>
            </div>

            {!usaFatorR && (
              <ResultadoCalculo
                resultado={resultado}
                mostrarEmail={mostrarEmail}
                setMostrarEmail={setMostrarEmail}
                email={email}
                setEmail={setEmail}
                mensagemEnvio={mensagemEnvio}
                onEnviarEmail={enviarEmail}
                isVisible={isVisible}
                calculando={calculando}
              />
            )}
            
            <div aria-live="polite">
              {usaFatorR && resultadoFatorR && (
                <div
                  id="resultado-fator-r"
                  role="region"
                  aria-labelledby="titulo-resultado-fator-r"
                  className={`bg-naf-subtle border border-naf-gray/20 rounded-xl shadow-inner mt-4 p-5 transition-all duration-500 ease-out ${isVisible ? "opacity-100" : "opacity-0"}`}
                >
                  <p className="text-sm text-naf-ink">Ano de referência: {resultadoFatorR.ano}</p>
                  <h3 id="titulo-resultado-fator-r" className="font-bold text-naf-ink mb-3">
                    {resultadoFatorR.modo === "previsao" ? "Previsão com valores mensais constantes" : "Resultado pelo histórico informado"}
                  </h3>
                  {resultadoFatorR.modo === "previsao" && (
                    <p className="text-sm text-naf-ink mb-3">
                      Cenário hipotético: {formatarMoedaFatorR(resultadoFatorR.faturamentoMensal)} de receita e{" "}
                      {formatarMoedaFatorR(resultadoFatorR.folhaMensal)} de folha por mês, repetidos por {parametros.dados?.pj.mesesHistorico} meses.
                      Esta previsão não substitui o cálculo com o histórico real.
                    </p>
                  )}
                  <div className="space-y-2 text-sm text-naf-ink">
                    <p>
                      <strong>{resultadoFatorR.modo === "previsao" ? `Receita projetada em ${resultadoFatorR.mesesHistorico} meses: ` : `Receita dos ${resultadoFatorR.mesesHistorico} meses anteriores: `}</strong>
                      {formatarMoedaFatorR(resultadoFatorR.receita12Meses)}
                    </p>
                    <p>
                      <strong>{resultadoFatorR.modo === "previsao" ? `Folha projetada em ${resultadoFatorR.mesesHistorico} meses: ` : `Folha dos ${resultadoFatorR.mesesHistorico} meses anteriores: `}</strong>
                      {formatarMoedaFatorR(resultadoFatorR.folha12Meses)}
                    </p>
                    <p>
                      <strong>{resultadoFatorR.modo === "previsao" ? "Fator R previsto: " : "Fator R obtido: "}</strong>
                      {formatarPercentualFatorR(resultadoFatorR.fatorR)}
                    </p>
                    <p>
                      <strong>{resultadoFatorR.modo === "previsao" ? "Anexo previsto: " : "Anexo aplicado: "}</strong>
                      Anexo {resultadoFatorR.anexo}
                    </p>
                    <p>
                      <strong>Faixa do anexo: </strong>
                      {resultadoFatorR.faixa}ª faixa
                    </p>
                    <p>
                      <strong>Alíquota nominal: </strong>
                      {formatarPercentualFatorR(resultadoFatorR.aliquotaNominal)}
                    </p>
                    <p>
                      <strong>Parcela a deduzir: </strong>
                      {formatarMoedaFatorR(resultadoFatorR.parcelaDeduzir)}
                    </p>
                    <p>
                      <strong>Alíquota efetiva do Simples Nacional: </strong>
                      {formatarPercentualFatorR(resultadoFatorR.aliquotaEfetiva)}
                    </p>
                    <p>
                      {resultadoFatorR.modo === "previsao" && "Neste cenário: "}
                      {resultadoFatorR.anexo === "III"
                        ? `Fator R igual ou superior a ${formatarPercentualFatorR(resultadoFatorR.limiteFatorR)}: aplicação do Anexo III.`
                        : `Fator R inferior a ${formatarPercentualFatorR(resultadoFatorR.limiteFatorR)}: aplicação do Anexo V.`}
                    </p>

                    {resultadoFatorR.folhaZerada && (
                      <p className="text-xs">
                        Com folha acumulada zero e receita acumulada positiva, aplica-se o Fator R
                        de {formatarPercentualFatorR(resultadoFatorR.fatorR)} previsto na regulamentação, embora a divisão
                        direta resulte em zero.
                      </p>
                    )}
                  </div>

                  {resultadoFatorR.modo === "previsao" && (
                    <p className="text-sm text-naf-ink mt-3">
                      <strong>Folha mensal para atingir {formatarPercentualFatorR(resultadoFatorR.limiteFatorR)} neste cenário: </strong>
                      {formatarMoedaFatorR(resultadoFatorR.folhaMensalReferencia)}.
                      Essa referência considera valores constantes e não garante o enquadramento de uma empresa com histórico diferente.
                    </p>
                  )}

                  <p className="text-lg font-bold text-naf-accent mt-3 pt-3 border-t border-naf-gray/30">
                    {resultadoFatorR.modo === "previsao" ? "Simples Nacional mensal previsto: " : "Simples Nacional estimado: "}
                    {formatarMoedaFatorR(resultadoFatorR.simples)}
                  </p>

                  <p className="text-xs text-naf-ink mt-3">
                    Este valor não inclui INSS nem eventual IRPF do pró-labore.
                    A simulação não contempla início de atividade, retenções
                    ou receitas segregadas.
                  </p>

                  <p className="text-xs text-naf-ink mt-2">
                    Comparativo calculado no servidor e salvo no seu histórico.
                  </p>
                  <div className="text-sm mt-3 border-t pt-3">
                    <MemoriaCompleta memoria={resultadoFatorR.memoriaCompleta} />
                    <p>Total PF: {moeda(resultadoFatorR.comparativo.impostoPF)}</p>
                    <p>Total PJ e do titular: {moeda(resultadoFatorR.comparativo.impostoPJ)}</p>
                    <p>Melhor opção: {resultadoFatorR.comparativo.melhorOpcao}</p>
                    <p>Economia mensal: {moeda(resultadoFatorR.comparativo.economiaMensal)}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
