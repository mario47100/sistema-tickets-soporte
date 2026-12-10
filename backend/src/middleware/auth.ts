import { createMiddleware } from "hono/factory";
import type { UserRole } from "../db/schema";
import { auth } from "../lib/auth";
import { forbidden, unauthorized } from "../lib/errors";
import type { AppEnv, AuthedEnv } from "../types";

/**
 * 1) sessionMiddleware: corre en todas las rutas /api.
 *    Lee la cookie de sesión, la valida contra la base de datos y deja
 *    `user` y `session` en el contexto (o null si no hay sesión).
 */
export const sessionMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const result = await auth.api.getSession({ headers: c.req.raw.headers });
  c.set("user", result?.user ?? null);
  c.set("session", result?.session ?? null);
  await next();
});

/** 2) requireAuth: corta la petición con 401 si no hay usuario autenticado. */
export const requireAuth = createMiddleware<AuthedEnv>(async (c, next) => {
  if (!c.get("user")) throw unauthorized();
  await next();
});

/**
 * 3) requireRole: corta con 403 si el usuario no tiene uno de los roles permitidos.
 *    Se usa después de requireAuth, por ejemplo: requireRole("agente").
 */
export const requireRole = (...roles: UserRole[]) =>
  createMiddleware<AuthedEnv>(async (c, next) => {
    if (!roles.includes(c.get("user").role as UserRole)) throw forbidden();
    await next();
  });
