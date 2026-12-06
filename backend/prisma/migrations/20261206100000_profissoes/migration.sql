CREATE TABLE "profissoes" (
  "codigo" TEXT NOT NULL PRIMARY KEY,
  "nome" TEXT NOT NULL,
  "utilizaFatorR" BOOLEAN NOT NULL,
  "permiteComparativo" BOOLEAN NOT NULL DEFAULT false,
  "anexo" TEXT NOT NULL CHECK ("anexo" IN ('III', 'IV', 'V')),
  "ativo" BOOLEAN NOT NULL DEFAULT true,
  "ordem" INTEGER NOT NULL DEFAULT 0
);

-- LC 123/2006, art. 18: profissões sujeitas ao Fator R e advocacia no Anexo IV.
-- permiteComparativo descreve o escopo do simulador, não o enquadramento fiscal.
INSERT INTO "profissoes" ("codigo", "nome", "utilizaFatorR", "permiteComparativo", "anexo", "ordem") VALUES
  ('psicologo', 'Psicólogo(a)', true, true, 'III', 1),
  ('arquiteto', 'Arquiteto(a)', true, true, 'III', 2),
  ('advogado', 'Advogado(a)', false, true, 'IV', 3),
  ('medico', 'Médico(a)', true, false, 'III', 4),
  ('dentista', 'Dentista', true, false, 'III', 5);
