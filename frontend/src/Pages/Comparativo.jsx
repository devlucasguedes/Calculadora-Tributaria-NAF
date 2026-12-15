import CondicoesSimulacao from '../components/CondicoesSimulacao';
import MemoriaCompleta from '../components/MemoriaCompleta';
import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import useProfissoes from "../hooks/useProfissoes";
import EstadoConsulta from "../components/EstadoConsulta";
import useParametros from "../hooks/useParametros";
import AnoTributario from "../components/AnoTributario";
import { formatarMemoria, moeda, percentual } from "../utils/memoriaCalculo";
import GraficoPontoEquilibrio from "../components/GraficoPontoEquilibrio";
import FolhaMensal from "../components/FolhaMensal";

export default function Comparativo() {
  const [renda, setRenda] = useState("");
  const [proLabore, setProLabore] = useState('');
  const [cumpreObrigacoes, setCumpreObrigacoes] = useState(true);
  const [custos, setCustos] = useState("");
  const [folhaMensal, setFolhaMensal] = useState('');
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState(null);
  const [isVisible, setIsVisible] = useState(false);
  const [showTooltipRenda, setShowTooltipRenda] = useState(false);
  const [showTooltipCustos, setShowTooltipCustos] = useState(false);
  const catalogo = useProfissoes(false);
  const parametros = useParametros();
  const { profissao, setProfissao, profissoes } = catalogo;
  
  const [mostrarEmail, setMostrarEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [mensagemEnvio, setMensagemEnvio] = useState("");
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [erroPdf, setErroPdf] = useState("");
  const [calculando, setCalculando] = useState(false);

  useEffect(() => { setResultado(null); }, [parametros.ano, folhaMensal, proLabore, cumpreObrigacoes]);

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

  const handleRendaChange = (e) => {
    setResultado(null);
    const valor = parseFloat(e.target.value);
    if (parametros.dados && valor > parametros.dados.limiteRendaMensal) {
      setErro(`O valor máximo permitido é ${moeda(parametros.dados.limiteRendaMensal)}`);
      setRenda(parametros.dados.limiteRendaMensal);
    } else {
      setErro("");
      setRenda(e.target.value);
    }
  };

  const calcularComparativo = async () => {
    if (calculando || (catalogo.indisponivel || parametros.indisponivel)) return;
    const rendaNum = parseFloat(renda);
    const custosNum = parseFloat(custos);

    if (!Number.isFinite(rendaNum) || !Number.isFinite(custosNum) || rendaNum < 0 || rendaNum > parametros.dados.limiteRendaMensal || custosNum < 0) {
      setResultado(`Informe renda entre zero e ${moeda(parametros.dados.limiteRendaMensal)} e custos não negativos.`);
      return;
    }

    setCalculando(true);
    setErroPdf("");
    setResultado(null);
    try {
      const response = await api.post("/api/simulacoes", {
        profissao,
        ano: Number(parametros.ano),
        rendaMensal: renda,
        custosMensais: custos,
        proLabore: proLabore === '' ? undefined : proLabore, cumpreObrigacoesAcessorias: cumpreObrigacoes,
        folhaPagamento: folhaMensal === '' ? undefined : folhaMensal,
      });

      const { melhorOpcao, economiaMensal } = response.data.simulacao;

      const memoria = formatarMemoria(response.data.memoria);

      const { siglaVencedora } = response.data.memoria.comparativo;

      setResultado({
        simulacao: { id: response.data.simulacao.id, ano: memoria.ano, profissao, profissaoNome: response.data.memoria.entrada.profissaoNome, faturamento: rendaNum, custos: custosNum },
        pontoEquilibrio: response.data.pontoEquilibrio,
        pf: memoria.pf,
        pj: memoria.pj,
        fatorR: response.data.memoria.fatorR,
        maisVantajoso: melhorOpcao,
        siglaVencedora,
        diferenca: economiaMensal,
        memoriaCompleta: response.data.memoria,
        comparativo: response.data.memoria.comparativo
      });

      setMostrarEmail(false);
      setMensagemEnvio("");

    } catch (error) {
      console.error("Erro ao salvar comparativo no banco:", error);
      const mensagemErro = error.response?.data?.error || "Erro ao processar o comparativo no servidor.";
      setResultado(mensagemErro);
    } finally {
      setCalculando(false);
    }
  };

  const [enviandoEmail, setEnviandoEmail] = useState(false);
  const enviarEmail = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setMensagemEnvio("Por favor, insira um e-mail válido.");
      return;
    }
    if (!resultado?.simulacao?.id) {
      setMensagemEnvio("Calcule o comparativo antes de enviar por e-mail.");
      return;
    }
    setEnviandoEmail(true);
    try {
      const response = await api.post(`/api/simulacoes/${resultado.simulacao.id}/email`, { email: email.trim() });
      setMensagemEnvio(response.data.enviado
        ? `Comparativo enviado para ${email.trim()} com sucesso!`
        : "Envio registrado: o servidor ainda não tem SMTP configurado (modo simulado).");
      setEmail("");
    } catch (error) {
      setMensagemEnvio(error.response?.data?.error || "Não foi possível enviar o e-mail. Tente novamente.");
    } finally {
      setEnviandoEmail(false);
    }
  };

  const gerarPDF = async () => {
    if (gerandoPdf || !resultado || typeof resultado === "string") return;
    setGerandoPdf(true);
    setErroPdf("");
    const simulacaoConcluida = resultado;
    const emitidoEm = new Date();

    try {
      const { criarPdfComparativo } = await import("../utils/pdfComparativo");
      const documento = criarPdfComparativo(simulacaoConcluida, emitidoEm);
      await documento.save(`Comparativo_Tributario_${simulacaoConcluida.simulacao.profissao}.pdf`, { returnPromise: true });
    } catch (error) {
      console.error("Falha ao processar o arquivo PDF:", error);
      setErroPdf("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      setGerandoPdf(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-naf-page">
      <Navbar />
      
      <main className="flex-grow flex flex-col items-center py-10 px-4">
        {/* CABEÇALHO DA PÁGINA */}
        <div className={`text-center mb-8 entrada-naf delay-200 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
          <h1 className="text-3xl font-bold text-naf-ink mb-2">Descubra onde você paga menos impostos</h1>
          <p className="text-naf-muted font-medium max-w-xl mx-auto">
            Preencha os dados abaixo e o sistema fará um raio-x completo comparando o regime como Autônomo (PF) e como Empresa (PJ).
          </p>
        </div>

        {/* CONTAINER DOS INPUTS */}
        <div
          className={`w-full max-w-4xl bg-naf-card rounded-3xl shadow-xl border border-naf-line entrada-naf delay-400 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div className="px-6 pt-6 md:px-8 md:pt-8">
            <EstadoConsulta {...catalogo} assunto="profissões" />
            <div className="max-w-xs"><AnoTributario consulta={parametros} disabled={calculando} />
            <CondicoesSimulacao proLabore={proLabore} setProLabore={setProLabore} cumpreObrigacoes={cumpreObrigacoes} setCumpreObrigacoes={setCumpreObrigacoes} disabled={calculando} /></div>
            <div className="max-w-md mt-4"><FolhaMensal value={folhaMensal} onChange={setFolhaMensal} obrigatoria={catalogo.profissaoSelecionada?.utilizaFatorR} disabled={calculando} /></div>
          </div>
          <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
            <div className="w-full">
              <label htmlFor="profissao" className="block mb-2 text-sm font-medium text-naf-ink">Sua Profissão</label>
              <select
                id="profissao"
                value={profissao}
                disabled={calculando || (catalogo.indisponivel || parametros.indisponivel)}
                onChange={(e) => { setProfissao(e.target.value); setResultado(null); }}
                className="w-full border border-naf-field px-4 py-3 rounded-xl focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none transition cursor-pointer"
              >
                {profissoes.map(({ codigo, nome }) => <option key={codigo} value={codigo}>{nome}</option>)}
              </select>
            </div>

            <div className="w-full">
              <div className="relative flex items-center gap-1 mb-2">
                <label htmlFor="renda" className="text-sm font-medium text-naf-ink">Renda Mensal (R$)</label>
                <button
                  type="button"
                  aria-label="Ajuda sobre Renda Mensal"
                  aria-expanded={showTooltipRenda}
                  className="text-naf-muted hover:text-naf-ink focus:outline-none focus:ring-2 focus:ring-naf-accent rounded-full cursor-help"
                  onMouseEnter={() => setShowTooltipRenda(true)}
                  onMouseLeave={() => setShowTooltipRenda(false)}
                  onFocus={() => setShowTooltipRenda(true)}
                  onBlur={() => setShowTooltipRenda(false)}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
                </button>
                {showTooltipRenda && <div role="tooltip" className="absolute z-20 w-64 max-w-full p-3 text-sm text-white bg-gray-800 rounded-xl shadow-xl bottom-full left-0 mb-2 border border-gray-700">Sua receita bruta total prevista para o mês.</div>}
              </div>
              <input
                id="renda"
                type="number"
                value={renda}
                onChange={handleRendaChange}
                disabled={calculando || (catalogo.indisponivel || parametros.indisponivel)}
                max={parametros.dados?.limiteRendaMensal}
                placeholder="Ex: 5000"
                className="w-full border border-naf-field px-4 py-3 rounded-xl focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none transition"
              />
              <div aria-live="polite" className="relative">
                {erro && <p className="text-naf-accent text-xs mt-1 absolute font-medium">{erro}</p>}
              </div>
            </div>

            <div className="w-full">
              <div className="relative flex items-center gap-1 mb-2">
                <label htmlFor="custos" className="text-sm font-medium text-naf-ink">Custos Dedutíveis (R$)</label>
                <button
                  type="button"
                  aria-label="Ajuda sobre Custos Dedutíveis"
                  aria-expanded={showTooltipCustos}
                  className="text-naf-muted hover:text-naf-ink focus:outline-none focus:ring-2 focus:ring-naf-accent rounded-full cursor-help"
                  onMouseEnter={() => setShowTooltipCustos(true)}
                  onMouseLeave={() => setShowTooltipCustos(false)}
                  onFocus={() => setShowTooltipCustos(true)}
                  onBlur={() => setShowTooltipCustos(false)}
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
                </button>
                {showTooltipCustos && <div role="tooltip" className="absolute z-20 w-64 max-w-full p-3 text-sm text-white bg-gray-800 rounded-xl shadow-xl bottom-full left-0 mb-2 border border-gray-700">Despesas do seu negócio (aluguel, internet, etc). Usado apenas para abater a base da PF.</div>}
              </div>
              <input
                id="custos"
                type="number"
                value={custos}
                disabled={calculando || (catalogo.indisponivel || parametros.indisponivel)}
                onChange={(e) => { setCustos(e.target.value); setResultado(null); }}
                placeholder="Ex: 800"
                className="w-full border border-naf-field px-4 py-3 rounded-xl focus:ring-2 focus:ring-naf-accent focus:border-transparent outline-none transition"
              />
            </div>
          </div>

          <div className="px-6 md:px-8 pb-8">
            <button onClick={calcularComparativo} disabled={calculando || (catalogo.indisponivel || parametros.indisponivel)} className="w-full bg-naf-red text-white font-bold py-4 rounded-xl hover:bg-[#a62b18] focus:outline-none focus:ring-2 focus:ring-naf-accent focus:ring-offset-2 hover:scale-[1.01] transition-all duration-300 ease-out shadow-md text-lg cursor-pointer">
              {calculando ? "Calculando..." : "Analisar Vantagem Tributária"}
            </button>
          </div>

          {/* ÁREA DE RESULTADOS E PDF */}
          <div aria-live="polite">
            {resultado && typeof resultado === "string" ? (
              <p className="text-naf-accent font-medium text-center pb-8">{resultado}</p>
            ) : resultado && (
              <div className="border-t border-naf-line bg-naf-subtle rounded-b-3xl">
                <div id="resultado-comparativo" className="p-6 md:p-8 bg-naf-card">
                  <div className={"mb-8 p-6 rounded-2xl border-2 text-center shadow-sm " + (resultado.siglaVencedora === 'PJ' ? 'border-naf-pj bg-naf-pj-bg text-naf-pj' : 'border-naf-pf bg-naf-pf-bg text-naf-pf')}>
                    <h3 className="text-xl font-bold text-naf-ink mb-1">{resultado.comparativo.equivalente ? 'Os custos são equivalentes:' : 'A melhor opção para você é:'}</h3>
                    <p className="text-3xl font-extrabold mb-2">{resultado.maisVantajoso}</p>
                    <p className="text-naf-copy font-medium">{resultado.comparativo.equivalente ? 'Não há diferença mensal em centavos.' : <>Atuando como {resultado.siglaVencedora}, a diferença estimada é <strong>{moeda(resultado.diferenca)}</strong> por mês.</>}</p>
                  </div>

                  <p className="text-center text-sm">Ano de referência: {resultado.simulacao.ano}</p>
                  <h4 className="text-center font-bold text-naf-ink mb-4 uppercase tracking-wider text-sm">Resumo Detalhado dos Cálculos</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className={"p-5 rounded-xl border-2 shadow-md " + (resultado.siglaVencedora === 'PF' ? 'border-naf-pf bg-naf-card' : 'border-naf-line bg-naf-tint')}>
                      <h3 className="font-bold text-xl text-naf-ink mb-4 border-b border-naf-line pb-2 flex items-center justify-between">Pessoa Física (PF) {resultado.siglaVencedora === 'PF' && <span className="text-xs bg-naf-pf-bg text-naf-pf px-2 py-1 rounded-full uppercase">Recomendado</span>}</h3>
                      <div className="space-y-3 text-sm text-naf-copy">
                        <div className="flex justify-between"><span>Base de Cálculo:</span> <span className="font-semibold">R$ {resultado.pf.base.toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>Dedução aplicada:</span><span>{moeda(resultado.pf.deducaoAplicada)}</span></div>
                        <div className="flex justify-between"><span>Redução mensal:</span><span>{moeda(resultado.pf.reducao)}</span></div>
                        <div className="flex justify-between"><span>Faixa IRPF:</span> <span className="font-semibold">{resultado.pf.faixa}</span></div>
                        <div className="flex justify-between"><span>Dedução Permitida:</span> <span className="font-semibold text-naf-pj">- R$ {resultado.pf.parcelaDedutivel.toFixed(2)}</span></div>
                      </div>
                      <div className="mt-5 pt-3 border-t border-naf-line flex justify-between items-end"><span className="font-bold text-naf-ink">Custo Mensal:</span><span className="text-2xl font-black text-naf-accent">R$ {resultado.pf.total.toFixed(2)}</span></div>
                    </div>

                    <div className={"p-5 rounded-xl border-2 shadow-md " + (resultado.siglaVencedora === 'PJ' ? 'border-naf-pj bg-naf-card' : 'border-naf-line bg-naf-tint')}>
                      <h3 className="font-bold text-xl text-naf-ink mb-4 border-b border-naf-line pb-2 flex items-center justify-between">Pessoa Jurídica (PJ) {resultado.siglaVencedora === 'PJ' && <span className="text-xs bg-naf-pj-bg text-naf-pj px-2 py-1 rounded-full uppercase">Recomendado</span>}</h3>
                      <div className="space-y-3 text-sm text-naf-copy">
                        <div className="flex justify-between"><span>Simples ({resultado.pj.aliquota}):</span> <span className="font-semibold">R$ {resultado.pj.simples.toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>Anexo:</span><span>{resultado.pj.anexo}</span></div>
                        {resultado.fatorR && <div className="flex justify-between"><span>Fator R:</span><span>{percentual(resultado.fatorR.fatorR)}</span></div>}
                        <div className="flex justify-between"><span>Pró-labore base:</span> <span className="font-semibold">R$ {resultado.pj.salarioBase.toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>INSS Mensal ({resultado.pj.aliquotaInss}):</span> <span className="font-semibold">R$ {resultado.pj.inss.toFixed(2)}</span></div>
                      </div>
                      <div className="mt-5 pt-3 border-t border-naf-line flex justify-between items-end"><span className="font-bold text-naf-ink">Custo Mensal:</span><span className="text-2xl font-black text-naf-accent">R$ {resultado.pj.total.toFixed(2)}</span></div>
                    </div>
                  </div>
                </div>

                <div className="px-4 sm:px-6 md:px-8 py-6 border-t border-naf-line bg-naf-card">
                  <MemoriaCompleta memoria={resultado.memoriaCompleta} />
                  {resultado.pontoEquilibrio ? (
                    <GraficoPontoEquilibrio nomeProfissao={resultado.simulacao.profissaoNome} dados={resultado.pontoEquilibrio} />
                  ) : (
                    <p className="text-sm text-naf-copy">Não foi possível exibir o gráfico desta simulação.</p>
                  )}
                </div>

                <div className="px-6 md:px-8 pb-8 pt-4 flex flex-col gap-4 border-t border-naf-line">
                  <button onClick={gerarPDF} disabled={gerandoPdf} className={`w-full bg-naf-action text-white font-bold py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-naf-ink focus:ring-offset-2 transition-all duration-300 shadow-md flex items-center justify-center gap-2 cursor-pointer ${gerandoPdf ? 'opacity-70 cursor-wait' : 'hover:bg-naf-action-hover hover:-translate-y-1'}`}>
                    <svg className={`w-5 h-5 ${gerandoPdf ? 'animate-bounce' : ''}`} aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                    {gerandoPdf ? "Processando e Baixando PDF..." : "Baixar relatório em PDF"}
                  </button>
                  <p className="text-sm text-naf-copy">
                    Inclui o gráfico PF × PJ, a memória de cálculo e o ponto de equilíbrio, quando disponível.
                    Os valores são estimativas.
                  </p>
                  {erroPdf && <p role="alert" className="text-sm font-medium text-naf-accent">{erroPdf}</p>}

                  <div className="text-center mt-2">
                    <button onClick={() => setMostrarEmail(!mostrarEmail)} aria-expanded={mostrarEmail} aria-controls="sessao-email" className="text-sm font-bold text-naf-muted hover:text-naf-ink focus:outline-none focus:ring-2 focus:ring-naf-ink focus:ring-offset-2 rounded px-2 py-1 transition-colors underline cursor-pointer bg-transparent border-none">
                      Deseja enviar os resultados para o seu e-mail?
                    </button>
                  </div>

                  {mostrarEmail && (
                    <div id="sessao-email" className="mt-2 space-y-3 p-4 bg-naf-card border border-naf-field rounded-xl shadow-sm">
                      <label htmlFor="email" className="block text-sm font-medium text-naf-ink">Qual e-mail deve receber a simulação?</label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contato@exemplo.com" className="flex-grow border border-naf-field px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-ink focus:border-transparent outline-none text-sm" />
                        <button onClick={enviarEmail} disabled={enviandoEmail} className="bg-naf-red disabled:opacity-60 text-white px-6 py-2 rounded-xl hover:bg-[#a62b18] focus:outline-none focus:ring-2 focus:ring-naf-accent focus:ring-offset-2 transition text-sm font-bold cursor-pointer shadow-sm">{enviandoEmail ? "Enviando..." : "Enviar Agora"}</button>
                      </div>
                      <div aria-live="polite">
                        {mensagemEnvio && <p className="text-sm font-bold text-naf-pj">{mensagemEnvio}</p>}
                      </div>
                    </div>
                  )}
                </div>

                <div className="px-6 md:px-8 pb-8 pt-6 border-t border-naf-line bg-naf-card rounded-b-3xl">
                  <div className="text-center mb-4">
                    <h4 className="font-bold text-naf-ink uppercase tracking-wider text-sm flex items-center justify-center gap-2">
                      <svg className="w-5 h-5 text-naf-accent" aria-hidden="true" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                      Conteúdo Recomendado Para Você
                    </h4>
                    <p className="text-sm text-naf-muted">Separamos este vídeo do Sebrae para te ajudar a entender melhor o regime {resultado.siglaVencedora}.</p>
                  </div>
                  
                  <div className="aspect-video w-full max-w-2xl mx-auto rounded-xl overflow-hidden shadow-lg border border-naf-line">
                    {resultado.siglaVencedora === 'PJ' ? (
                      <iframe className="w-full h-full" src="https://www.youtube.com/embed/yMlNDLDlk2c" title="Como funciona o Simples Nacional" frameBorder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen></iframe>
                    ) : (
                      <iframe className="w-full h-full" src="https://www.youtube.com/embed/QtPQq3di4xI" title="Como fazer o Carnê-Leão e Livro Caixa" frameBorder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen></iframe>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
