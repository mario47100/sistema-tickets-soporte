# Sistema de Tickets de Soporte Interno

Aplicación full stack para gestionar solicitudes de soporte técnico: los **empleados** crean tickets,
los **agentes** los toman, les dan seguimiento hasta resolverlos, y el equipo tiene un **dashboard**
con métricas clave.

![CI](https://github.com/mario47100/sistema-tickets-soporte/actions/workflows/ci.yml/badge.svg)

| Dashboard (agente) | Detalle de ticket |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Detalle](docs/screenshots/detalle.png) |

---

## Índice

1. [Stack](#stack)
2. [Funcionalidades](#funcionalidades)
3. [Inicio rápido con Docker (un comando)](#inicio-rápido-con-docker-un-comando)
4. [Desarrollo local](#desarrollo-local)
5. [Variables de entorno](#variables-de-entorno)
6. [Estructura del proyecto](#estructura-del-proyecto)
7. [Modelo de datos](#modelo-de-datos)
8. [API](#api)
9. [Decisiones técnicas](#decisiones-técnicas)
10. [Tests y CI](#tests-y-ci)
11. [Limitaciones y siguientes pasos](#limitaciones-y-siguientes-pasos)

---

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + Vite + TanStack Router (rutas por archivos) + TanStack Query + Tailwind CSS 4 |
| Backend | Bun + Hono |
| Base de datos | PostgreSQL 16 + Drizzle ORM (schema tipado y migraciones) |
| Autenticación | Better Auth (email + contraseña, sesiones con cookie httpOnly) |
| Validación | Zod (backend) + validación en formularios (frontend) |
| Infraestructura | Docker Compose, nginx, GitHub Actions |

## Funcionalidades

**Requisitos**

- ✅ Registro, login y logout. Rol **empleado** (crea tickets) o **agente** (resuelve tickets).
- ✅ Rutas protegidas en backend (middleware) y frontend (`beforeLoad`), incluida protección por rol.
- ✅ Crear y editar tickets: título, descripción, categoría (hardware, software, red, accesos, otro) y prioridad (crítica, alta, media, baja).
- ✅ Listado: los empleados ven solo sus tickets; los agentes ven todos.
- ✅ Asignación a agentes (solo los agentes asignan, y solo a usuarios con rol agente).
- ✅ Estados con transiciones válidas: `abierto → en progreso → resuelto → cerrado`.
- ✅ Comentarios del creador y del agente asignado, con fecha.
- ✅ Filtros por estado, prioridad y categoría.
- ✅ `GET /api/dashboard`: tickets por estado y prioridad, tiempo promedio de resolución, abiertos hace más de 48 h sin asignar y los 5 más recientes, con su vista en el frontend.
- ✅ Validación de entradas, códigos HTTP correctos, errores con formato consistente y estados de carga y error en la UI.

**Bonus implementados**

- ✅ **Docker Compose:** base de datos + backend + frontend con un solo comando.
- ✅ **Tests:** 22 tests en el backend (unitarios de reglas de negocio + integración de endpoints críticos y autenticación).
- ✅ **CI:** GitHub Actions corre tipos, tests y build en cada push.
- ✅ **Paginación** en backend y frontend.
- ✅ **Búsqueda** por texto en título o descripción.
- ✅ **Notificaciones** (toasts) al crear, asignar, cambiar estado y comentar.
- ✅ **Seed** con usuarios y tickets realistas.
- ✅ **Historial de cambios de estado:** quién, cuándo, de qué estado a qué estado.

---

## Inicio rápido con Docker (un comando)

Requisito: [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
docker compose up --build -d
```

Abre **http://localhost:8080**. Las migraciones se aplican solas al arrancar el backend.

Para cargar los **datos de prueba**:

```bash
docker compose exec -e NODE_ENV=development backend bun src/db/seed.ts
```

> El seed borra los datos existentes, por eso está bloqueado en modo producción
> y hay que habilitarlo explícitamente con `NODE_ENV=development`.

**Usuarios de prueba** (contraseña de todos: `Demo1234!`)

| Email | Rol |
|---|---|
| `ana@demo.com` | empleado |
| `pedro@demo.com` | empleado |
| `maria@demo.com` | empleado |
| `luis@demo.com` | agente |
| `sofia@demo.com` | agente |

Para detener todo: `docker compose down`. Para borrar también los datos: `docker compose down -v`.

---

## Desarrollo local

Requisitos: [Bun](https://bun.sh) ≥ 1.4 y Docker (solo para PostgreSQL).

```bash
# 1. Base de datos
docker compose up -d db

# 2. Backend  →  http://localhost:3000
cd backend
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
bun install
bun run db:migrate
bun run db:seed               # opcional: datos de prueba
bun run dev

# 3. Frontend (en otra terminal)  →  http://localhost:5173
cd frontend
bun install
bun run dev
```

En desarrollo, Vite hace de proxy: el navegador llama a `localhost:5173/api/...` y Vite lo
reenvía a `localhost:3000`.

### Scripts

| Carpeta | Script | Qué hace |
|---|---|---|
| backend | `bun run dev` | API con recarga automática |
| backend | `bun test` | Corre los tests (usa la base `tickets_test`) |
| backend | `bun run typecheck` | Verifica tipos de TypeScript |
| backend | `bun run db:generate` | Genera una migración a partir de cambios en el schema |
| backend | `bun run db:migrate` | Aplica las migraciones pendientes |
| backend | `bun run db:seed` | Borra todo y carga datos de prueba |
| backend | `bun run db:studio` | Explorador visual de la base (Drizzle Studio) |
| frontend | `bun run dev` | SPA con hot reload |
| frontend | `bun run build` | Build de producción en `dist/` |
| frontend | `bun run typecheck` | Verifica tipos de TypeScript |

---

## Variables de entorno

Definidas en [`backend/.env.example`](backend/.env.example) y validadas con Zod al arrancar
(`src/env.ts`): si falta una, el servidor no inicia y dice exactamente cuál.

| Variable | Ejemplo | Descripción |
|---|---|---|
| `DATABASE_URL` | `postgres://tickets:tickets@localhost:5432/tickets_db` | Conexión a PostgreSQL |
| `PORT` | `3000` | Puerto del API |
| `BETTER_AUTH_SECRET` | *(≥ 32 caracteres aleatorios)* | Firma de las sesiones |
| `BETTER_AUTH_URL` | `http://localhost:3000` | URL pública del backend |
| `FRONTEND_URL` | `http://localhost:5173` | Origen permitido (CORS y validación de origen) |

`backend/.env.test` (versionado, sin secretos reales) apunta a la base `tickets_test` para los tests.

---

## Estructura del proyecto

```
├── backend/
│   ├── drizzle/                 # Migraciones SQL generadas por Drizzle (versionadas)
│   ├── src/
│   │   ├── db/
│   │   │   ├── schema/          # enums.ts · auth.ts (tablas de Better Auth) · tickets.ts
│   │   │   ├── index.ts         # Cliente de base de datos
│   │   │   ├── migrate.ts       # Aplica migraciones
│   │   │   └── seed.ts          # Datos de prueba
│   │   ├── lib/
│   │   │   ├── auth.ts          # Configuración de Better Auth
│   │   │   ├── ticket-rules.ts  # Reglas de negocio puras: máquina de estados y permisos
│   │   │   ├── errors.ts        # AppError + atajos (badRequest, forbidden…)
│   │   │   └── validation.ts    # Validación Zod → errores 400 por campo
│   │   ├── middleware/          # Sesión, requireAuth, requireRole, manejador de errores
│   │   ├── validators/          # Schemas Zod de cada endpoint
│   │   ├── services/            # Lógica de negocio + acceso a datos
│   │   ├── routes/              # Endpoints HTTP (delgados: validan → llaman al servicio → responden)
│   │   ├── app.ts               # Construye la app Hono (la usan el servidor y los tests)
│   │   └── index.ts             # Levanta el servidor
│   └── tests/                   # Tests unitarios y de integración
├── frontend/
│   ├── src/
│   │   ├── routes/              # Rutas por archivos de TanStack Router
│   │   │   ├── __root.tsx       # Raíz: notificaciones, 404 y pantalla de error
│   │   │   ├── login.tsx · register.tsx
│   │   │   ├── _app.tsx         # Layout protegido (exige sesión)
│   │   │   └── _app/            # tickets/ (listado, nuevo, detalle, editar) · dashboard.tsx (solo agentes)
│   │   ├── lib/                 # Cliente HTTP, auth, consultas, permisos de UI, tipos
│   │   └── components/          # UI reutilizable: botones, campos, badges, formulario de ticket
│   └── nginx.conf               # Servidor de producción (estáticos + proxy /api)
├── .github/workflows/ci.yml
└── docker-compose.yml
```

**Por qué esta organización:** cada capa tiene una sola responsabilidad. Las **rutas** solo
conocen HTTP; los **servicios** tienen la lógica y las consultas; las **reglas** (`ticket-rules.ts`)
son funciones puras sin base de datos, así que se testean de forma aislada y todas las decisiones
de permisos viven en un solo lugar.

Flujo de "crear ticket", de punta a punta:

```
Formulario (valida en el navegador)
  → POST /api/tickets (cookie de sesión)
  → sessionMiddleware → requireAuth → requireRole("empleado") → validate(Zod)
  → ticketService.createTicket(): transacción { INSERT ticket + INSERT historial }
  → 201 { data } → TanStack Query invalida la caché → toast → navega al detalle
```

---

## Modelo de datos

```mermaid
erDiagram
    user ||--o{ tickets : "crea (created_by)"
    user ||--o{ tickets : "atiende (assigned_to, nullable)"
    user ||--o{ comments : escribe
    user ||--o{ ticket_status_history : "cambia estado"
    tickets ||--o{ comments : tiene
    tickets ||--o{ ticket_status_history : registra
    user ||--o{ account : "credenciales (hash de contraseña)"
    user ||--o{ session : "sesiones activas"

    user {
        text id PK
        text name
        text email UK
        user_role role "empleado | agente"
        timestamptz created_at
    }
    tickets {
        int id PK "identity"
        varchar title "máx. 150"
        text description
        ticket_category category
        ticket_priority priority
        ticket_status status "default abierto"
        text created_by FK
        text assigned_to FK "nullable"
        timestamptz created_at
        timestamptz updated_at
        timestamptz resolved_at "nullable, automático"
    }
    comments {
        int id PK
        int ticket_id FK
        text user_id FK
        text content
        timestamptz created_at
    }
    ticket_status_history {
        int id PK
        int ticket_id FK
        text changed_by FK
        ticket_status from_status "null al crear"
        ticket_status to_status
        timestamptz changed_at
    }
```

**Decisiones del modelo**

- **Enums nativos de PostgreSQL** para rol, categoría, prioridad y estado: la base rechaza cualquier
  valor fuera de la lista. Los mismos arreglos (`USER_ROLES`, `TICKET_STATUSES`…) alimentan la
  validación Zod y el frontend, así que hay una sola fuente de verdad. Agregar una categoría
  = agregarla al arreglo + `bun run db:generate` (Drizzle genera el `ALTER TYPE ... ADD VALUE`).
- **Diferencia con el modelo sugerido:** la contraseña no está en `user` sino en `account.password`
  (hash scrypt). Better Auth separa la identidad (user) de la forma de autenticarse (account), lo que
  permitiría agregar login con Google sin tocar la tabla de usuarios. Por eso hay también `session`,
  `account` y `verification`.
- **IDs:** texto para usuarios (los genera Better Auth); entero autoincremental para tickets,
  porque "Ticket #42" es legible para las personas.
- **Integridad en la base de datos:** un `CHECK` garantiza que `resolved_at` tenga valor *si y solo si*
  el ticket está resuelto o cerrado. Aunque el código tuviera un error, la base no acepta datos incoherentes.
- **Fechas `timestamptz`** guardadas en UTC; el frontend las muestra en la hora local del navegador.
- **Índices** en las columnas que se filtran seguido: `status`, `created_by`, `assigned_to` y `created_at`.
- **Borrado:** `restrict` en el creador (no se borra un usuario con tickets), `set null` en el
  agente asignado y `cascade` de ticket → comentarios e historial.

---

## API

Todas las rutas (salvo `/health` y `/api/auth/*`) requieren sesión. Las respuestas exitosas usan
`{ data }` y **todos** los errores usan el mismo formato, incluidos los de autenticación (los de Better Auth
se convierten a este formato y se traducen al español en `normalizeAuthError`):

```json
{ "error": { "code": "BAD_REQUEST", "message": "Datos inválidos",
             "details": [{ "field": "title", "message": "El título debe tener al menos 5 caracteres" }] } }
```

| Método | Ruta | Quién | Descripción |
|---|---|---|---|
| POST | `/api/auth/sign-up/email` | público | Registro (`name`, `email`, `password`, `role`) |
| POST | `/api/auth/sign-in/email` | público | Login |
| POST | `/api/auth/sign-out` | sesión | Logout |
| GET | `/api/me` | sesión | Usuario actual |
| GET | `/api/tickets` | sesión | Listado. Query: `status`, `priority`, `category`, `search`, `assigned=me\|unassigned` (agentes), `page`, `pageSize` |
| POST | `/api/tickets` | empleado | Crear ticket |
| GET | `/api/tickets/:id` | creador o agente | Detalle con comentarios e historial |
| PATCH | `/api/tickets/:id` | creador (si está abierto) o agente (si no está cerrado) | Editar título, descripción, categoría o prioridad |
| PATCH | `/api/tickets/:id/assignee` | agente | Asignar `{ assigneeId }` (debe ser agente) |
| PATCH | `/api/tickets/:id/status` | según la máquina de estados | Cambiar estado `{ status }` |
| POST | `/api/tickets/:id/comments` | creador o agente asignado | Comentar `{ content }` |
| GET | `/api/users/agents` | agente | Lista de agentes (para asignar) |
| GET | `/api/dashboard` | agente | Métricas |

**Códigos HTTP:** `400` datos inválidos · `401` sin sesión · `403` sin permiso · `404` no existe
(o no es visible para el usuario) · `409` choca con el estado actual · `422` email ya registrado (Better Auth).

---

## Decisiones técnicas

**Máquina de estados.** Las transiciones válidas viven en `STATUS_TRANSITIONS`
(`abierto → en_progreso → resuelto → cerrado`). No se puede saltar ni retroceder.
`checkStatusChange()` distingue dos tipos de rechazo:
- **409 (transición inválida):** por ejemplo, saltar de abierto a cerrado, o empezar un ticket sin agente.
- **403 (sin permiso):** el cambio es válido, pero este usuario no puede hacerlo.

Reglas de quién: a *en progreso* y *resuelto* solo lo pasa el **agente asignado**. A *cerrado* lo pasa
el agente asignado o el **creador**, que así confirma que su problema quedó resuelto.

**`resolved_at` automático.** Lo llena el servicio al pasar a *resuelto* (nadie lo envía) y el
`CHECK` de la base lo respalda.

**Transacciones y concurrencia.** El cambio de estado y su registro en el historial se guardan en
una transacción. El `UPDATE` incluye `WHERE status = <estado leído>`: si dos agentes cambian el
mismo ticket a la vez, el segundo recibe un 409 en lugar de pisar el cambio del primero
(control de concurrencia optimista).

**Permisos.**
- El backend es la única barrera real: middleware `requireAuth` / `requireRole` + reglas en `ticket-rules.ts`.
- El frontend tiene un espejo de esas reglas (`ticket-permissions.ts`) solo para decidir qué botones mostrar.
- Un empleado que pide el ticket de otro recibe **404 y no 403**, para no revelar que ese ticket existe.

**Roles en el registro.**
- Para poder probar el sistema, el formulario de registro permite elegir el rol, validado con Zod.
- Un *hook* de Better Auth **bloquea cambiar el rol después** (`/update-user` con `role` → 403); sin esto, un empleado podría darse permisos de agente.
- *Trade-off:* en producción, los agentes deberían crearlos un administrador. El enunciado no define un rol "manager", así que el dashboard se muestra a los **agentes**; agregar `manager` sería un valor más en el enum y en `requireRole`.

**Dashboard en SQL.** Las métricas se calculan en PostgreSQL (`GROUP BY`, `COUNT`, `AVG`) y no
trayendo filas a JavaScript, y las 5 consultas corren en paralelo. El promedio de resolución es:

```sql
SELECT AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600)
FROM tickets WHERE resolved_at IS NOT NULL;
```

Si no hay tickets resueltos, devuelve `null` en lugar de `0`, para no sugerir que se resuelven al instante.

**Frontend.**
- **TanStack Query** maneja el estado del servidor: caché, carga, errores y refresco tras cada mutación con `invalidateQueries`.
- **Los filtros del listado viven en la URL** (`?status=abierto&page=2`): se pueden compartir, sobreviven a F5 y el botón "atrás" funciona. Los valores se validan, así que una URL manipulada se ignora.
- **Validación en los dos lados:** el formulario da respuesta inmediata y el backend vuelve a validar todo.
- **Mismo origen:** en desarrollo, el proxy de Vite; en Docker, nginx. El navegador solo habla con un origen, la cookie de sesión es del mismo sitio y no hay problemas de CORS.
- `routeTree.gen.ts` (generado por TanStack Router) se versiona para que el chequeo de tipos funcione en un clon recién descargado.

---

## Tests y CI

```bash
cd backend && bun test
```

- **Unitarios** (`tests/ticket-rules.test.ts`): máquina de estados y permisos, sin base de datos.
- **Integración** (`tests/tickets.api.test.ts`): crear ticket, asignar agente, cambiar estado (flujo completo,
  saltos inválidos, agente no asignado), validaciones y visibilidad. Las peticiones pasan por todas las capas
  hasta PostgreSQL.
- **Autenticación** (`tests/auth.api.test.ts`): formato común de los errores de login y registro, rechazo de
  nombre vacío o contraseña en blanco, y que
  nadie pueda cambiarse el rol después de registrarse.
- Usan la base **`tickets_test`**, separada: `tests/setup.ts` la crea, la migra, la vacía antes de cada
  test y **se niega a correr** si la base no termina en `_test`.

**GitHub Actions** (`.github/workflows/ci.yml`), en cada push y pull request a `main`:
- **Backend:** levanta PostgreSQL, revisa los tipos y corre los tests.
- **Frontend:** revisa los tipos y hace el build.

---

## Limitaciones y siguientes pasos

- **Escalabilidad:** con mucho volumen, conviene paginación por cursor en lugar de `OFFSET`, una búsqueda
  con índice de texto completo (`tsvector`/`pg_trgm`) en lugar de `ILIKE`, y cachear el dashboard.
- **Reabrir tickets:** hoy un ticket cerrado es definitivo; podría agregarse `resuelto → en_progreso`
  si el empleado indica que el problema sigue.
- **Rol administrador** para crear agentes, en lugar de elegir el rol al registrarse.
- **Notificaciones por correo** al asignar o resolver, y actualizaciones en tiempo real (WebSocket o SSE).
- **Tests end-to-end del frontend** (Playwright) dentro del CI.

---

Desarrollado por **Mario Roberto González Fuentes** como prueba técnica (Fase 2) para Club Cashin.
