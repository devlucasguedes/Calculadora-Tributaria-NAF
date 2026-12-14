import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import useProfissoes from "../hooks/useProfissoes";
import { baixarHistoricoCsv, formatarDataHistorico } from "../utils/csvHistorico";
import DetalheSimulacao from "../components/DetalheSimulacao";

export default function Historico() {
  const { profissoes } = useProfissoes();
  const [calculos, setCalculos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [erroExportacao, setErroExportacao] = useState("");
  const [mensagemExportacao, setMensagemExportacao] = useState("");
  const [isVisible, setIsVisible] = useState(false);
  const [selecionada, setSelecionada] = useState(null);
  const [aviso, setAviso] = useState('');
  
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
    const buscarHistorico = async () => {
      try {
        const response = await api.get("/api/simulacoes");
        if (!Array.isArray(response.data)) throw new Error("Histórico inválido.");
        setCalculos(response.data);
      } catch (err) {
        console.error("Erro ao buscar histórico:", err);
        setErro("Não foi possível carregar o seu histórico de simulações.");
      } finally {
        setCarregando(false);
      }
    };

    if (token) buscarHistorico();
  }, [token]);

  const exportarHistorico = () => {
    if (carregando || erro || calculos.length === 0) return;
    setErroExportacao("");
    setMensagemExportacao("");
    try {
      baixarHistoricoCsv(calculos, new Date(), profissoes);
      setMensagemExportacao(`Download solicitado com ${calculos.length} ${calculos.length === 1 ? "simulação" : "simulações"}.`);
    } catch (error) {
      console.error("Erro ao exportar histórico:", error);
      setErroExportacao("Não foi possível exportar o histórico. Tente novamente ou recarregue a página.");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-naf-page">
      <Navbar />

      <main className="flex-grow flex flex-col items-center py-10 px-4">
        {/* Cabeçalho */}
        <div className={`text-center mb-8 transition-all duration-700 ease-out delay-200 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
          <h1 className="text-3xl font-bold text-naf-ink mb-2">Suas Simulações Salvas</h1>
          <p className="text-naf-muted font-medium max-w-xl mx-auto">
            Confira abaixo o histórico de todos os cálculos e comparativos tributários guardados em sua conta.
          </p>
        </div>

        {/* Listagem / Tabela */}
        <div className={`w-full max-w-5xl bg-naf-card rounded-3xl shadow-xl border border-naf-line p-4 sm:p-6 md:p-8 transition-all duration-700 ease-out delay-400 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
            <p id="descricao-exportacao" className="text-sm text-naf-copy max-w-xl">
              Baixe as simulações deste histórico em CSV para abrir no Excel ou em outra planilha.
              Datas e horários seguem o fuso de Fortaleza (UTC-3).
            </p>
            <button
              type="button"
              onClick={exportarHistorico}
              disabled={carregando || Boolean(erro) || calculos.length === 0}
              aria-describedby="descricao-exportacao"
              className="w-full sm:w-auto shrink-0 px-5 py-3 bg-naf-action text-white text-sm font-bold rounded-xl hover:bg-naf-action-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-naf-accent focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Exportar histórico (CSV)
            </button>
          </div>
          <p role="status" className="text-sm text-naf-copy mb-3">{mensagemExportacao}</p>
          {erroExportacao && <p role="alert" className="text-sm text-naf-accent font-semibold mb-3">{erroExportacao}</p>}
          <p role="status" className="text-sm text-naf-pj mb-3">{aviso}</p>
          {selecionada && <DetalheSimulacao key={selecionada} id={selecionada} profissoes={profissoes}
            onFechar={() => setSelecionada(null)} onExcluir={id => {
              setCalculos(itens => itens.filter(item => item.id !== id));
              setSelecionada(null); setAviso('Simulação excluída.'); setMensagemExportacao('');
            }} />}

          <div aria-live="polite">
            {carregando ? (
              <div className="text-center py-10 text-naf-muted font-medium animate-pulse">
                Carregando histórico do banco de dados...
              </div>
            ) : erro ? (
              <div className="text-center py-10 text-naf-accent font-semibold">
                {erro}
              </div>
            ) : calculos.length === 0 ? (
              <div className="text-center py-12">
                <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                <p className="text-naf-muted font-medium text-lg">Você ainda não realizou nenhuma simulação.</p>
                <button onClick={() => navigate("/comparativo")} className="mt-4 px-6 py-2.5 bg-naf-red text-white font-bold rounded-xl hover:bg-[#a62b18] focus:outline-none focus:ring-2 focus:ring-naf-accent focus:ring-offset-2 transition shadow-md cursor-pointer">
                  Fazer Primeiro Cálculo
                </button>
              </div>
            ) : (
              <>
                {/* Visualização Mobile (Cards) */}
                <div className="md:hidden space-y-4">
                  {calculos.map((item) => (
                    <div key={item.id} className="bg-naf-card border border-naf-line rounded-2xl p-4 shadow-sm">
                      <button type="button" onClick={() => { setSelecionada(item.id); setAviso(''); }} className="mb-3 underline text-naf-ink font-semibold">Ver detalhes</button>
                      <div className="flex justify-between items-center mb-3 border-b border-naf-line pb-2">
                        <span className="text-sm font-medium text-naf-muted">{formatarDataHistorico(item.createdAt)}</span>
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase ${
                            item.melhorOpcao.includes("PJ") 
                              ? "bg-naf-pj-bg text-naf-pj border border-naf-pj/40"
                              : "bg-naf-pf-bg text-naf-pf border border-naf-pf/40"
                          }`}>
                          Melhor: {item.melhorOpcao.includes("PJ") ? "PJ" : "PF"}
                        </span>
                      </div>
                      <div className="space-y-2 text-sm text-naf-copy">
                        <div className="flex justify-between"><span className="font-semibold text-naf-ink">Profissão:</span> <span className="capitalize">{profissoes.find(p => p.codigo === item.tipoProfissao)?.nome ?? item.tipoProfissao}</span></div>
                        <div className="flex justify-between"><span className="font-semibold text-naf-ink">Faturamento:</span> <span>R$ {item.faturamento.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span></div>
                        <div className="flex justify-between"><span className="font-semibold text-naf-ink">Livro Caixa:</span> <span>{item.custos != null ? `R$ ${item.custos.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—"}</span></div>
                        <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-naf-line">
                          <div>
                            <span className="block text-xs font-semibold text-naf-muted">Imposto PF</span>
                            <span className="font-bold text-naf-accent">R$ {item.impostoPF.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div className="text-right">
                            <span className="block text-xs font-semibold text-naf-muted">Imposto PJ</span>
                            <span className="font-bold text-naf-accent">R$ {item.impostoPJ.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                          </div>
                        </div>
                        <div className="mt-2 pt-2 text-center bg-naf-pj-bg rounded-lg p-2 border border-naf-pj/30">
                          <span className="block text-xs font-semibold text-naf-pj uppercase">Economia Mensal</span>
                          <span className="font-bold text-lg text-naf-pj">R$ {item.economiaMensal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Visualização Desktop (Tabela) */}
                <div className="hidden md:block overflow-x-auto rounded-2xl border border-naf-line shadow-inner">
                  <table className="min-w-full text-sm text-naf-copy">
                    <thead className="bg-naf-action text-white text-xs uppercase tracking-wider">
                      <tr>
                        <th className="py-4 px-4 text-left">Data</th>
                        <th className="py-4 px-4 text-left">Profissão</th>
                        <th className="py-4 px-4 text-left">Faturamento (Bruto)</th>
                        <th className="py-4 px-4 text-left">Livro Caixa (PF)</th>
                        <th className="py-4 px-4 text-left">Imposto PF</th>
                        <th className="py-4 px-4 text-left">Imposto PJ</th>
                        <th className="py-4 px-4 text-center">Melhor Opção</th>
                        <th className="py-4 px-4 text-right">Economia</th>
                        <th className="py-4 px-4 text-left">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-naf-line">
                      {calculos.map((item) => (
                        <tr key={item.id} className="hover:bg-naf-subtle/80 transition-colors">
                          <td className="py-4 px-4 font-medium text-naf-muted">
                            {formatarDataHistorico(item.createdAt)}
                          </td>
                          <td className="py-4 px-4 capitalize font-semibold text-naf-ink">
                            {profissoes.find(p => p.codigo === item.tipoProfissao)?.nome ?? item.tipoProfissao}
                          </td>
                          <td className="py-4 px-4 font-medium">
                            R$ {item.faturamento.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-4 text-naf-muted">
                            {item.custos != null ? `R$ ${item.custos.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—"}
                          </td>
                          <td className="py-4 px-4 text-naf-accent font-medium">
                            R$ {item.impostoPF.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-4 text-naf-accent font-medium">
                            R$ {item.impostoPJ.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-4 text-center">
                            <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase ${
                              item.melhorOpcao.includes("PJ") 
                                ? "bg-naf-pj-bg text-naf-pj border border-naf-pj/40"
                                : "bg-naf-pf-bg text-naf-pf border border-naf-pf/40"
                            }`}>
                              {item.melhorOpcao.includes("PJ") ? "PJ" : "PF"}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right font-bold text-naf-pj">
                            R$ {item.economiaMensal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-4"><button type="button" onClick={() => { setSelecionada(item.id); setAviso(''); }} className="underline text-naf-ink font-semibold">Ver detalhes</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
