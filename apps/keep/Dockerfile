# The Keep as a container (EXP-004; TASK-010 builds on it). Build from the repository
# root: docker build -f apps/keep/Dockerfile .
# Same Node.js as the build machine (FACT-012), which runs TypeScript directly.
FROM node:22.22.2-bookworm-slim@sha256:9f6d5975c7dca860947d3915877f85607946403fc55349f39b4bc3688448bb6e

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/protocol/package.json packages/protocol/
COPY packages/store/package.json packages/store/
COPY apps/keep/package.json apps/keep/
RUN pnpm install --frozen-lockfile --prod --filter "@gallants/keep..."

COPY packages/protocol/src packages/protocol/src
COPY packages/store/src packages/store/src
COPY apps/keep/src apps/keep/src

RUN mkdir /data && chown node /data
USER node
ENV KEEP_PORT=8080 KEEP_DB=/data/keep.db
EXPOSE 8080
CMD ["node", "apps/keep/src/main.ts"]
