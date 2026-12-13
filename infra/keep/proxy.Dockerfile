# The stack's proxy with the web app inside it (ADR-033, decision 1): Caddy serves the
# built app and passes /keep to the Keep, so there is one origin and no second host.
# Build from the repository root: docker build -f infra/keep/proxy.Dockerfile .
# Same Node.js as the Keep's image (FACT-012).
FROM node:22.22.2-bookworm-slim@sha256:9f6d5975c7dca860947d3915877f85607946403fc55349f39b4bc3688448bb6e AS app

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/protocol/package.json packages/protocol/
COPY packages/store/package.json packages/store/
COPY apps/keep/package.json apps/keep/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter "@gallants/web..."

# The web app's TypeScript settings extend the repository's.
COPY tsconfig.json ./
COPY packages/protocol/src packages/protocol/src
COPY packages/store/src packages/store/src
COPY apps/web apps/web

# The app is built for one Order (ADR-032): the Keep's own.
ARG ORDER_ROOT_KEY
ARG APP_BUILD=build:release
RUN VITE_ORDER_ROOT_KEY="$ORDER_ROOT_KEY" pnpm --filter @gallants/web run "$APP_BUILD"

FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
COPY --from=app /app/apps/web/dist /srv/app
