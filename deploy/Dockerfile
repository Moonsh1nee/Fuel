# Multi-stage build for the Fuel web app (Next.js standalone) in a pnpm monorepo.
FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /repo

# --- dependencies -----------------------------------------------------------
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
# Native deps (argon2, sharp) need a toolchain when no prebuilt binary exists.
RUN apk add --no-cache python3 make g++ && pnpm install --frozen-lockfile

# --- build ------------------------------------------------------------------
FROM deps AS builder
COPY . .
RUN pnpm --filter @fuel/web exec prisma generate
RUN pnpm --filter @fuel/web build

# --- runtime ----------------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /repo
ENV NODE_ENV=production
RUN addgroup -S fuel && adduser -S fuel -G fuel

# Standalone output contains its own node_modules subset.
COPY --from=builder --chown=fuel:fuel /repo/apps/web/.next/standalone ./
COPY --from=builder --chown=fuel:fuel /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=fuel:fuel /repo/apps/web/public ./apps/web/public
# Prisma schema + migrations are needed at deploy time (migrate deploy).
COPY --from=builder --chown=fuel:fuel /repo/apps/web/prisma ./apps/web/prisma

USER fuel
EXPOSE 3000
ENV PORT=3000 HOSTNAME=0.0.0.0
CMD ["node", "apps/web/server.js"]
