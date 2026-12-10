# Sistema de Tickets de Soporte Interno

Aplicación full stack para crear, asignar y dar seguimiento a solicitudes de soporte técnico,
con un dashboard de métricas para el manager del equipo.

> 🚧 En construcción. Este README se completa al final del proyecto con instrucciones
> detalladas, estructura y decisiones técnicas.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React + Vite + TanStack Router + Tailwind CSS |
| Backend | Bun + Hono |
| Base de datos | PostgreSQL + Drizzle ORM |
| Autenticación | Better Auth |

## Inicio rápido (desarrollo)

Requisitos: [Bun](https://bun.sh) y [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
# 1. Levantar PostgreSQL
docker compose up -d db

# 2. Backend
cd backend
cp .env.example .env      # en PowerShell: Copy-Item .env.example .env
bun install
bun run db:migrate
bun run dev               # http://localhost:3000/health
```
