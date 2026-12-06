import { useEffect, useState } from 'react';
import { buscarParametros } from '../services/parametros';

export default function useParametros() {
  const [ano, setAno] = useState(() => String(new Date().getFullYear()));
  const [tentativa, setTentativa] = useState(0);
  const [consulta, setConsulta] = useState({ chave: null, dados: null, erro: '' });
  const chave = `${ano}:${tentativa}`;
  useEffect(() => {
    const controller = new AbortController();
    buscarParametros(ano, controller.signal)
      .then(dados => {
        if (!controller.signal.aborted) setConsulta({ chave, dados, erro: '' });
      })
      .catch(error => {
        if (!controller.signal.aborted) setConsulta({ chave, dados: null,
          erro: error.response?.data?.error || 'Não foi possível carregar os parâmetros tributários.' });
      });
    return () => controller.abort();
  }, [ano, chave]);
  const carregando = consulta.chave !== chave;
  return { ano, setAno, carregando,
    dados: carregando ? null : consulta.dados,
    erro: carregando ? '' : consulta.erro,
    indisponivel: carregando || !consulta.dados,
    recarregar: () => setTentativa(valor => valor + 1) };
}
