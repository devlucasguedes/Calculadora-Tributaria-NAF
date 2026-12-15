// ===== Dependências e dados =====
const { PrismaClient } = require('@prisma/client');
const dados2026 = require('./dados/parametros2026.json');

const prisma = new PrismaClient();

// ===== Profissões (mesmos dados da migration) =====
const profissoes = [
  { codigo: 'psicologo', nome: 'Psicólogo(a)', utilizaFatorR: true, permiteComparativo: true, anexo: 'III', ordem: 1 },
  { codigo: 'arquiteto', nome: 'Arquiteto(a)', utilizaFatorR: true, permiteComparativo: true, anexo: 'III', ordem: 2 },
  { codigo: 'advogado', nome: 'Advogado(a)', utilizaFatorR: false, permiteComparativo: true, anexo: 'IV', ordem: 3 },
  { codigo: 'medico', nome: 'Médico(a)', utilizaFatorR: true, permiteComparativo: false, anexo: 'III', ordem: 4 },
  { codigo: 'dentista', nome: 'Dentista', utilizaFatorR: true, permiteComparativo: false, anexo: 'III', ordem: 5 },
];

// ===== Carga: cria só o que ainda não existe =====
async function main() {
  for (const profissao of profissoes) {
    await prisma.profissao.upsert({
      where: { codigo: profissao.codigo },
      update: {}, // não sobrescreve ajustes feitos no banco
      create: profissao,
    });
  }

  await prisma.parametroTributario.upsert({
    where: { ano: 2026 },
    update: {},
    create: { ano: 2026, dados: dados2026 },
  });

  console.log('Seed concluído.');
}

// ===== Execução e encerramento =====
main()
  .catch((erro) => {
    console.error('Falha no seed:', erro);
    process.exitCode = 1; // sinaliza o erro ao start.sh
  })
  .finally(() => prisma.$disconnect());