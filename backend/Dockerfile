# Imagen del backend (Bun + Hono)
FROM oven/bun:1.4-alpine

WORKDIR /app

# 1) Dependencias primero: Docker reutiliza esta capa si package.json no cambia
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# 2) Código y migraciones
COPY tsconfig.json ./
COPY src ./src
COPY drizzle ./drizzle

ENV NODE_ENV=production
EXPOSE 3000

# Al arrancar: aplica migraciones pendientes y luego levanta el API
CMD ["sh", "-c", "bun src/db/migrate.ts && bun src/index.ts"]
