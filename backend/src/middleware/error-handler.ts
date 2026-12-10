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

export const notFoundHandler: NotFoundHandler = (c) =>
  c.json({ error: { code: "NOT_FOUND", message: `Ruta no encontrada: ${c.req.method} ${c.req.path}` } }, 404);
