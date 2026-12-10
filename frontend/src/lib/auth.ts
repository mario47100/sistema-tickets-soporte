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

/** Traduce los códigos de error de Better Auth a mensajes en español. */
const AUTH_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email o contraseña incorrectos",
  USER_ALREADY_EXISTS: "Ya existe una cuenta con ese email",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese email",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres",
  INVALID_EMAIL: "El email no es válido",
};

export const authErrorMessage = (error: { code?: string; message?: string } | null) =>
  (error?.code && AUTH_ERRORS[error.code]) || error?.message || "No se pudo completar la operación";
