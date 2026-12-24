# syntax=docker/dockerfile:1.7
FROM node:22-alpine@sha256:c610fcdfb1d5b4740dd70c284ed3cb16bb857e0f7166196e36a5501df7a3aa32 AS builder

WORKDIR /app

# 1. Install dependencies from manifests first so volatile source edits do not
#    invalidate npm ci / npm install layers.
COPY vendor/oqlts/package.json vendor/oqlts/package-lock.json* /app/vendor/oqlts/
RUN --mount=type=cache,target=/root/.npm,id=cql-oqlts-npm-arm64 \
    npm ci --ignore-scripts --prefer-offline --no-audit --no-fund --prefix /app/vendor/oqlts

COPY packages/cql-runtime/package.json ./packages/cql-runtime/
COPY packages/cql-runtime-server/package.json ./packages/cql-runtime-server/

# Mirror the dev layout: a root-level node_modules symlink so every package
# (cql-runtime and cql-runtime-server) resolves @semcod/oqlts by walking up to
# /app/node_modules — oqlos/cql is not an npm workspace, so a file: dependency's
# own imports aren't covered by per-package installs alone.
RUN mkdir -p /app/node_modules/@semcod \
  && ln -s /app/vendor/oqlts /app/node_modules/@semcod/oqlts

# Install build-time toolchain (tsx brings esbuild) in builder only.
RUN --mount=type=cache,target=/root/.npm,id=cql-runtime-npm-arm64 \
    npm --prefix /app/packages/cql-runtime-server install --prefer-offline --no-audit --no-fund

# 2. Build vendored oqlts sources (rsynced without node_modules/dist, so overlay
#    preserves /app/vendor/oqlts/node_modules from step 1).
COPY vendor/oqlts /app/vendor/oqlts
RUN npm run build --prefix /app/vendor/oqlts

# 3. Copy volatile runtime sources last and bundle to plain ESM JS (keeping
#    @semcod/oqlts external so bind-mounted /app/vendor/oqlts/dist overrides work).
COPY packages/cql-runtime/src ./packages/cql-runtime/src/
COPY packages/cql-runtime-server/src ./packages/cql-runtime-server/src/
COPY runtime ./runtime
RUN ./packages/cql-runtime-server/node_modules/.bin/esbuild \
    packages/cql-runtime-server/src/server.ts \
    --bundle --platform=node --format=esm \
    --external:@semcod/oqlts \
    --outfile=packages/cql-runtime-server/dist/server.mjs

FROM node:22-alpine@sha256:c610fcdfb1d5b4740dd70c284ed3cb16bb857e0f7166196e36a5501df7a3aa32

WORKDIR /app
COPY --from=builder /app/vendor/oqlts/package.json /app/vendor/oqlts/package.json
COPY --from=builder /app/vendor/oqlts/dist /app/vendor/oqlts/dist
RUN mkdir -p /app/node_modules/@semcod \
  && ln -s /app/vendor/oqlts /app/node_modules/@semcod/oqlts
COPY --from=builder /app/packages/cql-runtime-server/dist/server.mjs ./packages/cql-runtime-server/dist/server.mjs

WORKDIR /app/packages/cql-runtime-server

ENV OQL_RUNTIME_HOST=0.0.0.0
ENV OQL_RUNTIME_PORT=8101
EXPOSE 8101

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8101/health || exit 1

CMD ["node", "dist/server.mjs"]
