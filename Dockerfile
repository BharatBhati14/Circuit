FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies using lockfile if present
FROM base AS deps
COPY package.json package-lock.json* pnpm-lock.yaml* yarn.lock* ./
COPY apps/web/package.json ./apps/web/package.json
COPY apps/api/package.json ./apps/api/package.json
RUN \
  if [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm install --frozen-lockfile; \
  elif [ -f yarn.lock ]; then yarn install --frozen-lockfile; \
  else npm install; fi

# Build target service (web or api)
FROM base AS builder
ARG SERVICE=web
ENV SERVICE=${SERVICE}
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN \
  if [ "$SERVICE" = "web" ]; then \
    npm run build --workspace=apps/web || (cd apps/web && npm run build); \
  elif [ "$SERVICE" = "api" ]; then \
    npm run build --workspace=apps/api || (cd apps/api && npm run build); \
  else \
    echo "Unknown SERVICE: $SERVICE" && exit 1; \
  fi

# Production runtime image
FROM base AS runner
ARG SERVICE=web
ENV SERVICE=${SERVICE}
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 circuituser

COPY --from=deps /app/node_modules ./node_modules

# Web runtime artifacts
COPY --from=builder --chown=circuituser:nodejs /app/apps/web/.next/standalone ./web-standalone
COPY --from=builder --chown=circuituser:nodejs /app/apps/web/.next/static ./web-standalone/apps/web/.next/static
COPY --from=builder --chown=circuituser:nodejs /app/apps/web/public ./web-standalone/apps/web/public

# API runtime artifacts
COPY --from=builder --chown=circuituser:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=circuituser:nodejs /app/apps/api/package.json ./apps/api/package.json

USER circuituser

EXPOSE 3000 4000

CMD ["sh", "-c", "if [ \"$SERVICE\" = \"api\" ]; then node apps/api/dist/index.js; else HOSTNAME=0.0.0.0 PORT=3000 node web-standalone/apps/web/server.js; fi"]