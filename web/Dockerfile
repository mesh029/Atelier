# Multi-stage production image for the ChessStudio web app.
# Build from repo root:
#   docker build -t atelier-web -f web/Dockerfile .
# Run:
#   docker run -p 3000:3000 \
#     -e DATABASE_URL=postgres://…?sslmode=require \
#     -e BETTER_AUTH_URL=https://your.domain \
#     -e BETTER_AUTH_SECRET=… \
#     atelier-web

FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.18.1 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY web/package.json ./web/
COPY packages/chess/package.json ./packages/chess/
COPY mobile/package.json ./mobile/
RUN pnpm install --frozen-lockfile

FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.18.1 --activate
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/web/node_modules ./web/node_modules
COPY --from=deps /app/packages ./packages
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/chess ./packages/chess
COPY web ./web
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter web build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# Standalone server from Next.js output
COPY --from=build /app/web/public ./web/public
COPY --from=build /app/web/.next/standalone ./
COPY --from=build /app/web/.next/static ./web/.next/static
EXPOSE 3000
CMD ["node", "web/server.js"]
