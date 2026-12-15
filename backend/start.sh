#!/bin/sh
set -e

# ===== Estrutura do banco =====
echo "Executando migrações do Prisma..."
npx prisma migrate deploy

# ===== Carga inicial (cria só o que falta) =====
npx prisma generate

echo "Executando o seed..."
npx prisma db seed

# ===== Aplicação =====
echo "Iniciando o servidor Express..."
npm start