# Programa de negócio. Construir a partir da raiz do repositório:
#   docker build -f apps/negocio/Dockerfile -t cadastro-negocio:<commit> .
# Sem validação nesta máquina (sem Docker): conferir o build na CI.
FROM node:24-bookworm-slim AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contratos/package.json packages/contratos/package.json
COPY apps/negocio/package.json apps/negocio/package.json
# Só o negócio e o que ele usa; as bibliotecas nativas (argon2, Kafka) vêm pré-compiladas para glibc.
RUN npm ci --omit=dev --workspace @cadastro/negocio --workspace @cadastro/contratos \
    --include-workspace-root=false --ignore-scripts=false

FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    UV_THREADPOOL_SIZE=8
WORKDIR /app
COPY --from=dependencias /app/node_modules ./node_modules
COPY package.json ./
COPY packages/contratos ./packages/contratos
COPY apps/negocio ./apps/negocio
# O Node 24 executa TypeScript direto (sem etapa de compilação); a imagem roda sem root.
USER node
EXPOSE 3443
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=3 \
  CMD ["node", "apps/negocio/src/operacao/verificar-saude.ts"]
CMD ["node", "apps/negocio/src/main.ts"]
