import EstadoConsulta from './EstadoConsulta';

export default function AnoTributario({ consulta, disabled = false }) {
  return (
    <div className="space-y-2">
      <label htmlFor="anoTributario" className="block text-sm font-medium text-naf-ink">Ano de referência</label>
      <input id="anoTributario" type="number" min="1900" max="9999" step="1"
        value={consulta.ano} onChange={event => consulta.setAno(event.target.value)} disabled={disabled}
        className="w-full border border-naf-field px-4 py-2 rounded-xl focus:ring-2 focus:ring-naf-accent outline-none disabled:opacity-60" />
      <EstadoConsulta {...consulta} assunto="parâmetros tributários" />
    </div>
  );
}
