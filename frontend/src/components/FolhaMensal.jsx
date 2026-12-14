export default function FolhaMensal({ value, onChange, obrigatoria, disabled }) {
  return (
    <div className="space-y-2">
      <label htmlFor="folhaComparativo" className="block text-sm font-medium text-naf-ink">Folha / pró-labore mensal (R$){obrigatoria ? ' *' : ' (opcional)'}</label>
      <input id="folhaComparativo" type="number" min="0" step="0.01" value={value}
        onChange={event => onChange(event.target.value)} disabled={disabled}
        className="w-full border border-naf-field px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-accent outline-none" />
      <p className="text-xs text-naf-muted">{obrigatoria
        ? 'Informe o valor para o cenário PJ e o Fator R. Use 0 se não houver folha. A previsão considera valores mensais constantes.'
        : 'Se não informado, o servidor usa o pró-labore estimado nos parâmetros do ano.'}</p>
    </div>
  );
}
