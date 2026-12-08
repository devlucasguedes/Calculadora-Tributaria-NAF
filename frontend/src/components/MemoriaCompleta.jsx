import { moeda, percentual } from '../utils/memoriaCalculo';

export default function MemoriaCompleta({ memoria }) {
  if (memoria?.versao !== 2) return null;
  const { pf, pj } = memoria;
  return <section className="space-y-4 text-sm text-naf-blue mt-4" aria-label="Memória tributária completa">
    <div className="grid sm:grid-cols-2 gap-4">
      <div><h4 className="font-bold">Tributos PF</h4>
        <p>INSS ({percentual(pf.aliquotaInss)}): {moeda(pf.inss)}</p>
        <p>Base do INSS: {moeda(pf.baseInss)}</p>
        <p>IRPF após redutor: {moeda(pf.imposto)}</p>
        <p>Total PF: <strong>{moeda(pf.total)}</strong></p>
        <p>Renda líquida PF: <strong>{moeda(pf.rendaLiquida)}</strong></p>
      </div>
      <div><h4 className="font-bold">Tributos PJ e do titular</h4>
        <p>Simples Nacional (Anexo {pj.anexo}): {moeda(pj.simples)}</p>
        <p>INSS do pró-labore: {moeda(pj.inss)}</p>
        <p>Complementação do INSS: {moeda(pj.complementoInss)}</p>
        <p>IRPF do pró-labore: {moeda(pj.irrfProLabore)}</p>
        <p>CPP fora do DAS: {moeda(pj.cpp)}</p>
        <p>Total PJ: <strong>{moeda(pj.total)}</strong></p>
        <p>Renda líquida PJ: <strong>{moeda(pj.rendaLiquida)}</strong></p>
      </div>
    </div>
    <details className="border rounded-xl p-3" open>
      <summary className="font-bold cursor-pointer">CBS e IBS — {memoria.ano}</summary>
      {[pf.consumo, pj.consumo].map(c => <div key={c.regime} className="mt-3">
        <p className="font-semibold">{c.regime}: {c.motivo}</p>
        <p>Receita anual projetada: {moeda(c.receitaAnualProjetada)}</p>
        <p className="text-xs">{c.hipoteseReducao}</p>
        <div className="overflow-x-auto"><table className="w-full text-left mt-2 text-xs">
          <thead><tr><th>Tributo</th><th>Transição</th><th>Aplicada</th><th>Apurado</th><th>Dispensado</th><th>Devido</th></tr></thead>
          <tbody>{['cbs', 'ibs'].map(nome => <tr key={nome}>
            <th>{nome.toUpperCase()}</th><td>{percentual(c[nome].aliquotaTransicao)}</td><td>{percentual(c[nome].aliquotaAplicada)}</td>
            <td>{moeda(c[nome].valorApurado)}</td><td>{moeda(c[nome].valorDispensado)}</td><td>{moeda(c[nome].valorDevido)}</td>
          </tr>)}</tbody>
        </table></div>
      </div>)}
    </details>
    <details className="border rounded-xl p-3"><summary className="font-bold cursor-pointer">Hipóteses da simulação</summary>
      <ul className="list-disc pl-5 mt-2 space-y-2">{memoria.hipoteses.map(texto => <li key={texto}>{texto}</li>)}</ul>
    </details>
  </section>;
}
