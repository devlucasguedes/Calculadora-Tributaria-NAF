-- Liga a simulação à profissão.
-- NOT VALID: vale para registros novos, sem travar em dados antigos.
ALTER TABLE "calculos" ADD CONSTRAINT "calculos_tipoProfissao_fkey"
  FOREIGN KEY ("tipoProfissao") REFERENCES "profissoes"("codigo")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

-- Liga a simulação aos parâmetros do ano.
ALTER TABLE "calculos" ADD CONSTRAINT "calculos_ano_fkey"
  FOREIGN KEY ("ano") REFERENCES "parametros_tributarios"("ano")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;