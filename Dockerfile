# One image: Bun serves the built game and the cloud-save API (SQLite on the /data volume).
FROM oven/bun:1.4.5-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun test src server && bun run build

FROM oven/bun:1.4.5-alpine
WORKDIR /app
# su-exec: start as root to fix volume ownership (Fly mounts volumes as root), then drop to the bun user
RUN apk add --no-cache su-exec && mkdir -p /data && chown bun:bun /data
COPY server/app.ts server/index.ts ./server/
COPY --from=build /app/dist ./dist
ENV DB_PATH=/data/saves.db STATIC_DIR=/app/dist PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["sh", "-c", "chown -R bun:bun /data && exec su-exec bun bun server/index.ts"]
