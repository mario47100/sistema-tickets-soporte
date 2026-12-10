import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { env } from "./env";
import { auth } from "./lib/auth";
import { sessionMiddleware } from "./middleware/auth";
import { errorHandler, normalizeAuthError, notFoundHandler } from "./middleware/error-handler";
import { dashboardRoutes } from "./routes/dashboard";
import { meRoutes } from "./routes/me";
import { ticketRoutes } from "./routes/tickets";
import { userRoutes } from "./routes/users";
import type { AppEnv } from "./types";

/**
 * Construcción de la app de Hono (sin levantar el servidor).
 * Separarla de index.ts permite usarla directamente en los tests.
 */
export const app = new Hono<AppEnv>();

// Log de cada petición (se omite en los tests para que la salida sea legible)
if (process.env.NODE_ENV !== "test") app.use("*", logger());

// CORS: solo el frontend puede llamar al API, enviando cookies (credentials)
app.use(
  "/api/*",
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  }),
);

app.get("/health", (c) => c.json({ status: "ok" }));

// Better Auth maneja todas sus rutas: /api/auth/sign-up/email, /sign-in/email, /sign-out, /get-session...
// Sus errores se convierten al formato común del API (y al español).
app.on(["GET", "POST"], "/api/auth/*", async (c) => normalizeAuthError(await auth.handler(c.req.raw)));

// A partir de aquí, toda ruta /api conoce al usuario actual (o null)
app.use("/api/*", sessionMiddleware);

app.route("/api/me", meRoutes);
app.route("/api/users", userRoutes);
app.route("/api/tickets", ticketRoutes);
app.route("/api/dashboard", dashboardRoutes);

app.onError(errorHandler);
app.notFound(notFoundHandler);
