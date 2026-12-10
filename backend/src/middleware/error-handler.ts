import type { ErrorHandler, NotFoundHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { AppError } from "../lib/errors";

/**
 * Manejador global de errores: todas las respuestas de error del API
 * tienen la misma forma { error: { code, message, details? } }.
 * Los errores inesperados se registran en consola y al cliente solo
 * le llega un mensaje genérico (no se filtran detalles internos).
 */
export const errorHandler: ErrorHandler = (err, c) => {
  if (err instanceof AppError) {
    return c.json(
      { error: { code: err.code, message: err.message, details: err.details } },
      err.status,
    );
  }

  // Errores que lanza Hono internamente (por ejemplo, un body que no es JSON válido)
  if (err instanceof HTTPException) {
    const isBadRequest = err.status === 400;
    return c.json(
      {
        error: {
          code: isBadRequest ? "BAD_REQUEST" : "HTTP_ERROR",
          message: isBadRequest ? "El cuerpo de la petición no es un JSON válido" : err.message,
        },
      },
      err.status,
    );
  }

  console.error("Error no controlado:", err);
  return c.json({ error: { code: "INTERNAL_ERROR", message: "Error interno del servidor" } }, 500);
};

/** Mensajes en español para los códigos de error de Better Auth. */
const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email o contraseña incorrectos",
  USER_ALREADY_EXISTS: "Ya existe una cuenta con ese email",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese email",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga",
  INVALID_EMAIL: "El email no es válido",
  VALIDATION_ERROR: "Datos inválidos",
};

/**
 * Better Auth responde sus errores como { code, message } (en inglés).
 * Esta función los convierte al formato del resto del API —
 * { error: { code, message } } — y traduce el mensaje, para que
 * TODOS los errores del API tengan la misma forma.
 */
export async function normalizeAuthError(response: Response): Promise<Response> {
  const isJson = response.headers.get("content-type")?.includes("application/json");
  if (response.ok || !isJson) return response;

  const body = (await response.clone().json().catch(() => null)) as { code?: string; message?: string } | null;
  if (!body || typeof body.message !== "string") return response;

  const code = body.code ?? "AUTH_ERROR";
  const headers = new Headers(response.headers);
  headers.delete("content-length"); // el cuerpo cambia de tamaño
  return new Response(
    JSON.stringify({ error: { code, message: AUTH_ERROR_MESSAGES[code] ?? body.message } }),
    { status: response.status, headers },
  );
}

export const notFoundHandler: NotFoundHandler = (c) =>
  c.json({ error: { code: "NOT_FOUND", message: `Ruta no encontrada: ${c.req.method} ${c.req.path}` } }, 404);
