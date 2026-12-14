import { useEffect, useId, useRef, useState } from "react";

const moeda = valor => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const compacto = valor => valor === 0 ? "0" : valor >= 1000
  ? `${(valor / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
  : valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

export default function GraficoPontoEquilibrio({ dados, nomeProfissao }) {
  const id = useId();
  const container = useRef(null);
  const [largura, setLargura] = useState(640);
  const [indice, setIndice] = useState(() => Math.max(0, dados.pontos.findIndex(ponto => ponto.renda === dados.rendaSimulada)));
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setLargura(Math.max(180, entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  const altura = 280, esquerda = 48, direita = largura - 16, topo = 24, fundo = 235;
  const teto = Math.max(500, Math.ceil(Math.max(...dados.pontos.flatMap(p => [p.impostoPF, p.impostoPJ])) * 1.1 / 500) * 500);
  const x = renda => esquerda + (renda / dados.rendaMaxima) * (direita - esquerda);
  const y = imposto => fundo - (imposto / teto) * (fundo - topo);
  const linha = campo => dados.pontos.map((p, i) => `${i ? "L" : "M"}${x(p.renda)},${y(p[campo])}`).join(" ");
  const selecionado = dados.pontos[Math.min(indice, dados.pontos.length - 1)];
  const faixas = dados.faixasPJ;
  const resumo = faixas.length
    ? `PJ com menor custo nas rendas aproximadamente entre ${faixas.map(faixa => `${moeda(faixa.de)} e ${moeda(faixa.ate)}`).join("; ")} por mês.`
    : `A PJ não apresenta menor custo na faixa de ${moeda(dados.rendaMinima)} a ${moeda(dados.rendaMaxima)} por mês.`;
  const diferenca = selecionado.economiaMensal;
  const vencedor = selecionado.equivalente ? "Custos equivalentes" : selecionado.melhorOpcao;
  const apontar = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    const renda = Math.max(0, Math.min(dados.rendaMaxima,
      ((event.clientX - rect.left) / rect.width * largura - esquerda) / (direita - esquerda) * dados.rendaMaxima));
    setIndice(dados.pontos.reduce((melhor, ponto, atual) =>
      Math.abs(ponto.renda - renda) < Math.abs(dados.pontos[melhor].renda - renda) ? atual : melhor, 0));
  };
  const divisoes = largura < 480 ? 2 : 5;
  const marcasX = Array.from({ length: divisoes + 1 }, (_, i) => dados.rendaMaxima * i / divisoes);

  return (
    <section aria-labelledby={`${id}-titulo`} className="min-w-0 text-naf-ink">
      <h2 id={`${id}-titulo`} className="text-xl font-bold mb-2">Ponto de equilíbrio: PF × PJ</h2>
      <p className="text-sm text-naf-copy">
        {nomeProfissao ?? dados.profissao} · Custos dedutíveis fixos de {moeda(dados.custosFixos)} por mês.
      </p>
      <p className="mt-4 rounded-xl bg-naf-tint border border-naf-field p-3 text-sm font-semibold">{resumo}</p>
      {dados.pontosEquilibrio.length > 0 && (
        <p className="mt-2 text-sm">Equilíbrio estimado: {dados.pontosEquilibrio.map(moeda).join("; ")} de renda mensal. Nesse ponto, os custos se igualam.</p>
      )}
      <div className="flex flex-wrap gap-x-5 gap-y-2 mt-5 mb-2 text-sm" aria-label="Legenda do gráfico">
        <span className="flex items-center gap-2"><span className="w-6 border-t-[3px] border-naf-ink" aria-hidden="true" />PF: IRPF + INSS + CBS/IBS</span>
        <span className="flex items-center gap-2"><span className="w-6 border-t-[3px] border-dashed border-naf-accent" aria-hidden="true" />PJ: tributos e encargos</span>
        <span className="flex items-center gap-2"><span className="w-4 h-4 bg-naf-chart-band border border-naf-pj" aria-hidden="true" />Faixa favorável à PJ</span>
      </div>
      <figure ref={container} className="w-full min-w-0">
        <svg role="img" aria-labelledby={`${id}-grafico-titulo ${id}-descricao`}
          viewBox={`0 0 ${largura} ${altura}`} className="w-full block" style={{ height: altura }}
          onPointerMove={apontar} onPointerDown={apontar}>
          <title id={`${id}-grafico-titulo`}>Tributos mensais de PF e PJ em função da renda mensal</title>
          <desc id={`${id}-descricao`}>{resumo} A linha contínua representa PF; a tracejada, PJ. Use o controle abaixo para consultar os valores.</desc>
          <g aria-hidden="true">
            <text x={esquerda} y="13" fontSize="11" fill="var(--color-naf-copy)">Tributos mensais (R$)</text>
            {faixas.map((faixa, i) => <rect key={i} x={x(faixa.de)} y={topo} width={x(faixa.ate) - x(faixa.de)} height={fundo - topo} fill="var(--color-naf-chart-band)" />)}
            {[0, 1, 2, 3, 4].map(i => {
              const valor = teto * i / 4;
              return <g key={i}>
                <line x1={esquerda} x2={direita} y1={y(valor)} y2={y(valor)} stroke="var(--color-naf-line)" />
                <text x={esquerda - 6} y={y(valor) + 4} fontSize="11" textAnchor="end" fill="var(--color-naf-copy)">{compacto(valor)}</text>
              </g>;
            })}
            {marcasX.map((valor, i) => <text key={valor} x={x(valor)} y={fundo + 18} fontSize="11"
              textAnchor={i === 0 ? "start" : i === marcasX.length - 1 ? "end" : "middle"} fill="var(--color-naf-copy)">{compacto(valor)}</text>)}
            <text x={(esquerda + direita) / 2} y={altura - 3} fontSize="11" textAnchor="middle" fill="var(--color-naf-copy)">Renda mensal (R$)</text>
            {dados.pontosEquilibrio.map(valor => <line key={valor} x1={x(valor)} x2={x(valor)} y1={topo} y2={fundo} stroke="var(--color-naf-chart-marker)" strokeDasharray="3 4" strokeWidth="1.5" />)}
            <path d={linha("impostoPF")} fill="none" stroke="var(--color-naf-ink)" strokeWidth="2.5" />
            <path d={linha("impostoPJ")} fill="none" stroke="var(--color-naf-accent)" strokeWidth="2.5" strokeDasharray="7 4" />
            <line x1={x(selecionado.renda)} x2={x(selecionado.renda)} y1={topo} y2={fundo} stroke="var(--color-naf-chart-axis)" strokeDasharray="2 3" />
            <circle cx={x(selecionado.renda)} cy={y(selecionado.impostoPF)} r="4" fill="var(--color-naf-ink)" stroke="var(--color-naf-card)" />
            <circle cx={x(selecionado.renda)} cy={y(selecionado.impostoPJ)} r="4" fill="var(--color-naf-accent)" stroke="var(--color-naf-card)" />
          </g>
        </svg>
      </figure>
      <label htmlFor={`${id}-renda`} className="block mt-4 text-sm font-semibold">Explore a renda mensal</label>
      <input id={`${id}-renda`} type="range" min="0" max={dados.pontos.length - 1} step="1" value={indice}
        onChange={event => setIndice(Number(event.target.value))} aria-valuetext={moeda(selecionado.renda)}
        className="w-full my-3 accent-naf-ink rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-naf-accent" />
      <output htmlFor={`${id}-renda`} aria-live="polite" className="block rounded-xl border border-naf-field p-3 text-sm leading-relaxed">
        Renda: <strong>{moeda(selecionado.renda)}</strong><br />
        PF: <strong>{moeda(selecionado.impostoPF)}</strong> · PJ: <strong>{moeda(selecionado.impostoPJ)}</strong><br />
        {vencedor}{!selecionado.equivalente && ` — diferença de ${moeda(diferenca)} por mês.`}
      </output>
      <p className="text-xs text-naf-copy mt-4 leading-relaxed">
        Projeção das regras usadas neste comparativo, mantendo os custos dedutíveis fixos e variando apenas a renda.
        {dados.folhaFixa != null && ` Folha mensal mantida em ${moeda(dados.folhaFixa)}.`}
        Os totais incluem os tributos e encargos detalhados na memória, usando a folha e o pró-labore do cenário.
        Não inclui honorários contábeis nem outros custos de abertura ou manutenção da empresa.
        Os valores são estimativas; o gráfico não representa lucro nem receita líquida.
      </p>
    </section>
  );
}
