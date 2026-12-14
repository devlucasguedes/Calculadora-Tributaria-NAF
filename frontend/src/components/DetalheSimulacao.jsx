import MemoriaCompleta from './MemoriaCompleta';
import { useEffect, useState } from 'react';
import api from '../services/api';
import { moeda, percentual } from '../utils/memoriaCalculo';
import { formatarDataHistorico } from '../utils/csvHistorico';

const monetario = valor => typeof valor === 'number' ? moeda(valor) : 'Não informado';

export default function DetalheSimulacao({ id, profissoes, onFechar, onExcluir }) {
  const [registro, setRegistro] = useState(null);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [confirmando, setConfirmando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/api/simulacoes/${id}`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setRegistro(data); })
      .catch(error => {
        if (!controller.signal.aborted) setErro(error.response?.data?.error || 'Não foi possível carregar a simulação.');
      });
    return () => controller.abort();
  }, [id, tentativa]);

  const excluir = async () => {
    if (excluindo) return;
    setExcluindo(true); setErroExclusao('');
    try {
      await api.delete(`/api/simulacoes/${id}`);
      onExcluir(id);
    } catch (error) {
      setErroExclusao(error.response?.data?.error || 'Não foi possível excluir. A simulação permanece no histórico.');
    } finally {
      setExcluindo(false);
    }
  };

  const memoria = registro?.memoria;
  const botao = 'rounded-lg border px-4 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-naf-accent disabled:opacity-50';
  return (
    <section aria-labelledby="titulo-detalhe" className="mb-6 rounded-2xl border border-naf-field bg-naf-subtle p-5 text-naf-ink">
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 id="titulo-detalhe" className="text-xl font-bold">Detalhes da simulação</h2>
        <button type="button" onClick={onFechar} disabled={excluindo} className={botao}>Fechar detalhes</button>
      </div>
      {erro ? (
        <div role="alert">
          <p>{erro}</p>
          <button type="button" className={botao} onClick={() => { setErro(''); setTentativa(valor => valor + 1); }}>Tentar novamente</button>
        </div>
      ) : !registro ? <p role="status">Carregando simulação...</p> : (
        <>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {[
              ['Profissão', memoria?.entrada?.profissaoNome ?? profissoes.find(p => p.codigo === registro.tipoProfissao)?.nome ?? registro.tipoProfissao],
              ['Data', formatarDataHistorico(registro.createdAt)],
              ['Ano de referência', registro.ano ?? 'Não registrado na versão anterior'],
              ['Renda mensal', monetario(registro.faturamento)],
              ['Custos mensais', monetario(registro.custos)],
              ['Total PF', monetario(registro.impostoPF)], ['Total PJ', monetario(registro.impostoPJ)],
              ['Melhor opção', registro.melhorOpcao], ['Economia mensal', monetario(registro.economiaMensal)],
            ].map(([nome, valor]) => <div key={nome}><dt className="font-semibold">{nome}</dt><dd>{valor}</dd></div>)}
          </dl>
          <h3 className="font-bold mt-5 mb-3">Memória de cálculo salva</h3>
          {!memoria ? <p className="text-sm">Esta simulação antiga não possui memória detalhada. Os valores originais foram preservados.</p> : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
              <div>
                <h4 className="font-bold mb-2">Pessoa Física</h4>
                <p>Base: {monetario(memoria.pf?.base)}</p>
                <p>Alíquota: {typeof memoria.pf?.aliquota === 'number' ? percentual(memoria.pf.aliquota) : 'Não informada'}</p>
                <p>Dedução aplicada: {monetario(memoria.pf?.deducaoAplicada)}</p>
                <p>Parcela a deduzir: {monetario(memoria.pf?.parcelaDedutivel)}</p>
                <p>Redução mensal: {monetario(memoria.pf?.reducao)}</p>
                <p>IRPF: {monetario(memoria.pf?.imposto)}</p>
              </div>
              <div>
                <h4 className="font-bold mb-2">Pessoa Jurídica</h4>
                <p>Anexo: {memoria.pj?.anexo ?? 'Não informado'}</p>
                <p>Alíquota efetiva: {typeof memoria.pj?.aliquota === 'number' ? percentual(memoria.pj.aliquota) : 'Não informada'}</p>
                <p>Simples Nacional: {monetario(memoria.pj?.simples)}</p>
                <p>Pró-labore base: {monetario(memoria.pj?.salarioBase)}</p>
                <p>INSS: {monetario(memoria.pj?.inss)}</p>
                {memoria.fatorR && <div className="mt-3">
                  <h4 className="font-bold">Fator R salvo</h4>
                  <p>Modo: {memoria.fatorR.modo === 'historico' ? 'Histórico real' : 'Previsão mensal'}</p>
                  <p>Receita acumulada: {monetario(memoria.fatorR.receita12Meses)}</p>
                  <p>Folha acumulada: {monetario(memoria.fatorR.folha12Meses)}</p>
                  <p>Fator R: {percentual(memoria.fatorR.fatorR)}</p>
                  <p>Folha mensal informada: {monetario(memoria.entrada?.folhaPagamento)}</p>
                </div>}
              </div>
            </div>
          )}
          <MemoriaCompleta memoria={memoria} />
          <p className="text-xs mt-3">Valores registrados na data da simulação; nenhuma regra atual é reaplicada ao abrir o histórico.</p>
          <div className="border-t mt-5 pt-4">
            {erroExclusao && <p role="alert" className="text-naf-accent mb-2">{erroExclusao}</p>}
            {confirmando ? (
              <div>
                <p className="text-sm mb-3">Excluir esta simulação de {formatarDataHistorico(registro.createdAt)}, com renda de {monetario(registro.faturamento)}? A exclusão é permanente.</p>
                <div className="flex gap-3">
                  <button type="button" className={botao + ' bg-naf-red text-white'} onClick={excluir} disabled={excluindo}>{excluindo ? 'Excluindo...' : 'Confirmar exclusão'}</button>
                  <button type="button" className={botao} onClick={() => setConfirmando(false)} disabled={excluindo}>Cancelar</button>
                </div>
              </div>
            ) : <button type="button" className={botao + ' text-naf-accent'} onClick={() => setConfirmando(true)}>Excluir simulação</button>}
          </div>
        </>
      )}
    </section>
  );
}
