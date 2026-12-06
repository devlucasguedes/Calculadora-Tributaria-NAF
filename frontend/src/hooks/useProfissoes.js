import { useEffect, useState } from 'react';
import api from '../services/api';

export default function useProfissoes(somenteComparativo = false) {
  const [dados, setDados] = useState([]);
  const [codigo, setCodigo] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.get('/api/profissoes', { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error('Catálogo inválido');
        setDados(data);
        setErro(data.length ? '' : 'Não há profissões disponíveis.');
      })
      .catch(() => {
        if (!controller.signal.aborted) setErro('Não foi possível carregar as profissões. Tente novamente.');
      })
      .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
    return () => controller.abort();
  }, [tentativa]);

  const profissoes = dados.filter(item => !somenteComparativo || item.permiteComparativo);
  const profissaoSelecionada = profissoes.find(item => item.codigo === codigo) ?? profissoes[0];
  const recarregar = () => {
    setCarregando(true);
    setErro('');
    setTentativa(valor => valor + 1);
  };
  return {
    profissoes, profissao: profissaoSelecionada?.codigo ?? '', setProfissao: setCodigo,
    profissaoSelecionada, carregando,
    erro: erro || (!carregando && !profissoes.length ? 'Não há profissões disponíveis para esta simulação.' : ''),
    recarregar,
    indisponivel: carregando || Boolean(erro) || !profissaoSelecionada
  };
}
