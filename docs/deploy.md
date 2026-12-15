# Publicação em nuvem (item opcional 2.6)

Arquitetura gratuita sugerida: **frontend na Vercel**, **backend no Render**
(Docker, via `render.yaml` na raiz) e **PostgreSQL no Neon** (ou Supabase).
O deploy é automático a cada push na `main`. Nenhum segredo fica no Git:
tudo é preenchido nos painéis/secret stores de cada serviço.

## 1. Banco de dados (Neon)
1. Crie um projeto em neon.tech e copie a connection string do PostgreSQL.
2. Ela será a `DATABASE_URL` do backend (mantenha `?sslmode=require`).
3. Migrações e seed rodam sozinhos na subida do backend (`backend/start.sh`:
   `prisma migrate deploy` + `prisma db seed`).

## 2. Backend (Render)
1. Em render.com: **New > Blueprint**, conecte este repositório. O
   `render.yaml` cria o serviço Docker com health check em `/health` e
   `autoDeploy: true` (redeploy a cada push na main).
2. Preencha as variáveis marcadas `sync: false`: `DATABASE_URL` (Neon) e,
   se for usar e-mail real, `SMTP_HOST/USER/PASS`, `MAIL_FROM`, `NAF_EMAIL`.
   `JWT_SECRET` é gerado pelo próprio Render.
3. O servidor escuta na `PORT` injetada pela nuvem (fallback `BACKEND_PORT`).

## 3. Frontend (Vercel)
1. Em vercel.com: **Add New > Project**, importe o repositório e defina
   **Root Directory = `frontend`** (o `frontend/vercel.json` já traz build
   Vite e rewrite de SPA).
2. Variável de ambiente: `VITE_API_URL=https://<seu-backend>.onrender.com`.
3. A Vercel redeploya automaticamente a cada push.

## 4. Deploy via GitHub Actions (alternativa/complemento)
`.github/workflows/deploy.yml` dispara os Deploy Hooks do Render e da Vercel
a cada push na `main`. Cadastre em *Settings > Secrets and variables >
Actions*: `RENDER_DEPLOY_HOOK_URL` e `VERCEL_DEPLOY_HOOK_URL`. Sem os
secrets, os jobs são pulados com aviso. Se o autoDeploy nativo das
plataformas estiver ligado, este workflow pode ser removido.

## Verificação pós-deploy
- `GET https://<backend>/health` → `200 {"status":"ok"}`
- `GET https://<backend>/docs` → Swagger UI
- Frontend abre, login funciona e uma simulação é salva no histórico.
