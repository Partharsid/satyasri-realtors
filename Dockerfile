# syntax=docker/dockerfile:1
# Next.js image for sites that Coolify used to build with Nixpacks.
FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Dev dependencies stay: `next start` needs typescript for next.config.ts, or it installs it on every start.
# Build-time settings arrive as a BuildKit secret, so they never end up in an image layer.
RUN --mount=type=secret,id=dotenv,target=/app/.env.production npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# Memory: a small young generation and a heap cap (live heap is ~55 MB) cut the peak from ~560 to ~320 MB; see bench/.
# MALLOC_ARENA_MAX stops glibc from keeping one memory arena per thread.
ENV NODE_OPTIONS="--max-old-space-size=256 --max-semi-space-size=2" MALLOC_ARENA_MAX=2
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
