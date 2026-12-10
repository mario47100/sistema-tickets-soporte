import type { AuthSession, AuthUser } from "./lib/auth";

/**
 * Tipos del contexto de Hono.
 * El middleware de sesión guarda aquí el usuario y la sesión, y cualquier
 * handler puede leerlos con c.get("user") de forma tipada.
 */
export type AppEnv = {
  Variables: {
    user: AuthUser | null;
    session: AuthSession["session"] | null;
  };
};

/** Variables garantizadas en rutas protegidas por requireAuth. */
export type AuthedEnv = {
  Variables: {
    user: AuthUser;
    session: AuthSession["session"];
  };
};
