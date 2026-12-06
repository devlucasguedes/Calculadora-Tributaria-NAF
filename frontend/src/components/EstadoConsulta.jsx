export default function EstadoConsulta({ carregando, erro, recarregar, assunto }) {
  if (carregando) return <p role="status" className="text-sm text-naf-blue">Carregando {assunto}...</p>;
  if (!erro) return null;
  return (
    <div role="alert" className="text-sm text-naf-red">
      <p>{erro}</p>
      <button type="button" onClick={recarregar} className="underline font-bold">Tentar novamente</button>
    </div>
  );
}
