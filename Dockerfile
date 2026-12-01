# Two images from one file:
#   web — nginx serving the built game and proxying /api to the api service
#   api — Bun cloud-save server (SQLite on the /data volume)
FROM oven/bun:1.4.5-alpine AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun test src server && bun run build

FROM nginx:1.31.10-alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80

FROM oven/bun:1.4.5-alpine AS api
WORKDIR /app
COPY server/app.ts server/index.ts ./server/
RUN mkdir -p /data && chown bun:bun /data
ENV DB_PATH=/data/saves.db PORT=3000
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["bun", "server/index.ts"]
