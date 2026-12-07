# Rotinas de operação (preparo do banco, migrações, tópico, carga de contas e recuperação).
# A mesma base do negócio, com outro comando; a rotina vem como argumento da tarefa ECS:
#   docker build -f apps/negocio/operacao.Dockerfile -t cadastro-operacao:<commit> .
#   (comando da tarefa: ["migrar"] | ["preparar-banco"] | ["criar-topico"] | ["carregar-contas"] | ["recuperar"])
# Sem validação nesta máquina (sem Docker): conferir o build na CI.
FROM node:24-bookworm-slim AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contratos/package.json packages/contratos/package.json
COPY apps/negocio/package.json apps/negocio/package.json
RUN npm ci --omit=dev --workspace @cadastro/negocio --workspace @cadastro/contratos \
    --include-workspace-root=false

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=dependencias /app/node_modules ./node_modules
COPY package.json ./
COPY packages/contratos ./packages/contratos
COPY apps/negocio ./apps/negocio
USER node
ENTRYPOINT ["node", "apps/negocio/src/operacao/tarefa.ts"]
