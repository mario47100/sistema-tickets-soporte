import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import { z, type ZodType } from "zod";
import { badRequest } from "./errors";

// Mensajes de error de Zod en español por defecto
z.config(z.locales.es());

/**
 * Envoltura de zValidator: si los datos no pasan el schema, lanza un 400
 * con nuestro formato de error y la lista de campos inválidos:
 *
 *   { error: { code: "BAD_REQUEST", message: "Datos inválidos",
 *              details: [{ field: "title", message: "..." }] } }
 *
 * Si pasan, el handler recibe los datos ya limpios y tipados con c.req.valid(...).
 */
export const validate = <Target extends keyof ValidationTargets, Schema extends ZodType>(
  target: Target,
  schema: Schema,
) =>
  zValidator(target, schema, (result) => {
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      throw badRequest("Datos inválidos", details);
    }
  });
