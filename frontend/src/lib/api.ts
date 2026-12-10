/**
 * Cliente HTTP del frontend. Todas las llamadas al API pasan por aquí:
 * - envían y reciben JSON
 * - incluyen la cookie de sesión (credentials: "include")
 * - convierten cualquier respuesta de error en un ApiError con un mensaje legible
 */

export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: FieldError[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ErrorBody = {
  // Formato de nuestro backend: { error: { code, message, details } }
  error?: { code?: string; message?: string; details?: FieldError[] };
  // Formato de Better Auth: { code, message }
  code?: string;
  message?: string;
};

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...init.headers },
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "No se pudo conectar con el servidor");
  }

  if (response.ok) {
    return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
  }

  const body = (await response.json().catch(() => ({}))) as ErrorBody;

  // Respuesta 5xx sin cuerpo JSON: normalmente el backend está apagado (el proxy de Vite responde 500)
  if (response.status >= 500 && !body.error && !body.message) {
    throw new ApiError(response.status, "SERVER_UNAVAILABLE", "El servidor no responde. ¿Está corriendo el backend?");
  }
  throw new ApiError(
    response.status,
    body.error?.code ?? body.code ?? "UNKNOWN_ERROR",
    body.error?.message ?? body.message ?? "Ocurrió un error inesperado",
    body.error?.details,
  );
}

/** Atajos para los métodos HTTP más usados. */
export const http = {
  get: <T>(path: string) => api<T>(path),
  post: <T>(path: string, body: unknown) => api<T>(path, { method: "POST", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => api<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
};

/** Mensaje para mostrar en pantalla a partir de cualquier error. */
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Ocurrió un error inesperado";
