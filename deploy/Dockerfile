# Reproducible web build; runtime never installs packages or runs migrations.
FROM node:24-alpine AS base
RUN corepack enable && apk add --no-cache openssl libc6-compat
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN apk add --no-cache python3 make g++ && pnpm install --frozen-lockfile --filter @fuel/web...

FROM deps AS migration
COPY apps/web/prisma apps/web/prisma
COPY apps/web/prisma.config.ts apps/web/prisma.config.ts
WORKDIR /repo/apps/web
CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]

FROM deps AS builder
COPY . .
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build pnpm --filter @fuel/web exec prisma generate
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build AUTH_SECRET=build-only-not-a-runtime-secret pnpm --filter @fuel/web build

FROM node:24-alpine AS runner
RUN apk add --no-cache openssl libc6-compat && addgroup -S fuel && adduser -S fuel -G fuel
WORKDIR /repo
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=builder --chown=fuel:fuel /repo/apps/web/.next/standalone ./
COPY --from=builder --chown=fuel:fuel /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=fuel:fuel /repo/apps/web/public ./apps/web/public
USER fuel
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 CMD node -e "fetch('http://127.0.0.1:3000/api/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
