import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * Error de la aplicación con código HTTP y un código legible para el frontend.
 * Los handlers lanzan AppError y el manejador global (app.onError) lo convierte
 * siempre en la misma forma de respuesta:
 *
 *   { "error": { "code": "NOT_FOUND", "message": "Ticket no encontrado" } }
 */
export class AppError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError(400, "BAD_REQUEST", message, details);
export const unauthorized = (message = "Debes iniciar sesión") =>
  new AppError(401, "UNAUTHORIZED", message);
export const forbidden = (message = "No tienes permiso para realizar esta acción") =>
  new AppError(403, "FORBIDDEN", message);
export const notFound = (message = "Recurso no encontrado") =>
  new AppError(404, "NOT_FOUND", message);
export const conflict = (message: string) => new AppError(409, "CONFLICT", message);
