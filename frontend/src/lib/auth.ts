import { queryOptions } from "@tanstack/react-query";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ApiError, http } from "./api";
import type { CurrentUser } from "./types";

/**
 * Cliente de Better Auth: expone signIn, signUp y signOut.
 * Usa el mismo origen del frontend; el proxy de Vite reenvía /api al backend.
 */
export const authClient = createAuthClient({
  baseURL: window.location.origin,
  // Le dice al cliente que el usuario tiene el campo extra "role" (para poder enviarlo al registrarse)
  plugins: [inferAdditionalFields({ user: { role: { type: "string", required: false } } })],
});

/**
 * Query del usuario actual (GET /api/me).
 * Devuelve null si no hay sesión, en lugar de lanzar error, para que las rutas
 * puedan decidir: "si es null → mandar al login".
 */
export const currentUserQuery = queryOptions({
  queryKey: ["current-user"],
  queryFn: async (): Promise<CurrentUser | null> => {
    try {
      const { data } = await http.get<{ data: CurrentUser }>("/api/me");
      return data;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  staleTime: 60_000,
});

/**
 * Mensaje legible de un error de login/registro.
 * El backend ya entrega los errores de autenticación en el formato común
 * { error: { code, message } } y en español; aquí solo se extrae el mensaje.
 */
type AuthError = { message?: string; error?: { message?: string } } | null;

export const authErrorMessage = (error: AuthError) =>
  error?.error?.message ?? error?.message ?? "No se pudo completar la operación";
