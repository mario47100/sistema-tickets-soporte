import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { z } from "zod";
import { db } from "../db";
import { account, session, user, USER_ROLES, verification } from "../db/schema";
import { env } from "../env";

/**
 * Configuración central de Better Auth.
 *
 * - Login con email y contraseña (hash con scrypt, lo hace Better Auth).
 * - Sesiones guardadas en la tabla `session` y enviadas al navegador en una
 *   cookie httpOnly (JavaScript del navegador no puede leerla → protege contra XSS).
 * - Campo extra `role` en el usuario: se elige al registrarse y luego no se
 *   puede cambiar desde el cliente.
 */
const nameSchema = z.string().trim().min(2).max(100);

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.FRONTEND_URL],
  // Sin logs de Better Auth durante los tests (por ejemplo, "User not found" en un login fallido)
  logger: { disabled: process.env.NODE_ENV === "test" },

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true, // al registrarse queda con sesión iniciada
  },

  user: {
    additionalFields: {
      role: {
        type: [...USER_ROLES],
        required: false,
        defaultValue: "empleado",
        input: true, // se puede enviar al registrarse...
        validator: { input: z.enum(USER_ROLES) }, // ...pero solo con un valor válido
      },
    },
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const body = (ctx.body ?? {}) as Record<string, unknown>;

      // El rol se elige al registrarse y NUNCA se puede cambiar después. Sin esto, un
      // empleado podría llamar a /update-user con { role: "agente" } y darse permisos.
      if (ctx.path === "/update-user" && "role" in body) {
        throw new APIError("FORBIDDEN", { message: "No está permitido cambiar el rol" });
      }

      // Better Auth valida el formato del email y el largo de la contraseña, pero acepta
      // un nombre vacío o una contraseña de solo espacios: lo validamos aquí.
      const isSignUp = ctx.path === "/sign-up/email";
      if ((isSignUp || (ctx.path === "/update-user" && "name" in body)) && !nameSchema.safeParse(body.name).success) {
        throw new APIError("BAD_REQUEST", {
          code: "INVALID_NAME",
          message: "El nombre es obligatorio (entre 2 y 100 caracteres)",
        });
      }
      if (isSignUp && typeof body.password === "string" && body.password.trim() === "") {
        throw new APIError("BAD_REQUEST", {
          code: "INVALID_PASSWORD",
          message: "La contraseña no puede estar formada solo por espacios",
        });
      }
    }),
  },
});

export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession["user"];
