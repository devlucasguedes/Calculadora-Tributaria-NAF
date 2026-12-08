export default function CondicoesSimulacao({ proLabore, setProLabore, cumpreObrigacoes, setCumpreObrigacoes, disabled }) {
  return <div className="space-y-3 text-sm text-naf-blue">
    <label className="block">Pró-labore do titular (R$)
      <input aria-label="Pró-labore do titular" type="number" min="0" step="0.01" value={proLabore}
        onChange={e => setProLabore(e.target.value)} disabled={disabled}
        className="w-full border border-naf-gray px-4 py-2 rounded-xl mt-1" />
    </label>
    <p className="text-xs">Separe o pró-labore da folha total quando houver outros valores na folha. Se vazio, a folha informada será tratada como pró-labore; sem ambos, será usada a estimativa do ano.</p>
    <label className="flex items-start gap-2">
      <input type="checkbox" checked={cumpreObrigacoes} onChange={e => setCumpreObrigacoes(e.target.checked)} disabled={disabled} className="mt-1" />
      Considerar as obrigações acessórias de CBS/IBS cumpridas ou ainda não exigíveis.
    </label>
    <p className="text-xs">Ao desmarcar, a comparação PF estima os débitos sem dispensa e sem créditos. O cenário PJ considera empresa do Simples Nacional.</p>
    <p className="text-xs">As reduções de CBS/IBS consideram serviço típico elegível e profissional habilitado. O enquadramento PF usa receita anual projetada constante.</p>
  </div>;
}
