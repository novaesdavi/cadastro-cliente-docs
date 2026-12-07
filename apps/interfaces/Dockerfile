# Servidor de interfaces e aplicação web. Construir a partir da raiz do repositório:
#   docker build -f apps/interfaces/Dockerfile -t cadastro-interfaces:<commit> .
# Sem validação nesta máquina (sem Docker): conferir o build na CI.
FROM node:24-bookworm-slim AS aplicacao-web
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contratos/package.json packages/contratos/package.json
COPY apps/interfaces/package.json apps/interfaces/package.json
COPY apps/negocio/package.json apps/negocio/package.json
RUN npm ci --workspace @cadastro/interfaces --workspace @cadastro/contratos \
    --include-workspace-root=true
COPY packages/contratos ./packages/contratos
COPY apps/interfaces ./apps/interfaces
COPY scripts/comprimir-web.mjs ./scripts/comprimir-web.mjs
COPY tsconfig.json tsconfig.web.json ./
RUN node node_modules/vite/bin/vite.js build --config apps/interfaces/vite.config.ts \
 && node scripts/comprimir-web.mjs

FROM node:24-bookworm-slim AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/contratos/package.json packages/contratos/package.json
COPY apps/interfaces/package.json apps/interfaces/package.json
COPY apps/negocio/package.json apps/negocio/package.json
RUN npm ci --omit=dev --workspace @cadastro/interfaces --workspace @cadastro/contratos \
    --include-workspace-root=false

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=dependencias /app/node_modules ./node_modules
COPY package.json ./
COPY packages/contratos ./packages/contratos
COPY apps/interfaces/package.json ./apps/interfaces/package.json
COPY apps/interfaces/src/servidor ./apps/interfaces/src/servidor
COPY --from=aplicacao-web /app/apps/interfaces/dist ./apps/interfaces/dist
USER node
EXPOSE 3443
HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=3 \
  CMD ["node", "apps/interfaces/src/servidor/verificar-saude.ts"]
CMD ["node", "apps/interfaces/src/servidor/main.ts"]
